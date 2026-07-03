import { useState, useRef } from "react";
import { format } from "date-fns";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListMyComplaints, 
  useCreateComplaint,
  useListNotices,
  getListMyComplaintsQueryKey
} from "@workspace/api-client-react";
import { ComplaintInputCategory, ComplaintInputPriority } from "@workspace/api-client-react";
import { uploadComplaintPhoto } from "@/lib/upload";
import { getToken } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusCircle, Image as ImageIcon, Bell, Clock, History, AlertTriangle } from "lucide-react";

const complaintSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  category: z.nativeEnum(ComplaintInputCategory),
  priority: z.nativeEnum(ComplaintInputPriority).optional(),
});

type ComplaintFormValues = z.infer<typeof complaintSchema>;

export default function ResidentDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(null);

  const { data: complaints, isLoading: complaintsLoading } = useListMyComplaints();
  const { data: notices, isLoading: noticesLoading } = useListNotices();
  
  const createComplaint = useCreateComplaint();

  const form = useForm<ComplaintFormValues>({
    resolver: zodResolver(complaintSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "others",
      priority: "low",
    },
  });

  const onSubmit = (data: ComplaintFormValues) => {
    createComplaint.mutate({ data }, {
      onSuccess: async (complaint) => {
        if (selectedFile) {
          try {
            await uploadComplaintPhoto(complaint.id, selectedFile, getToken());
          } catch (e) {
            toast({
              title: "Complaint created",
              description: "But failed to upload photo.",
              variant: "destructive",
            });
          }
        }
        
        toast({ title: "Complaint submitted successfully" });
        setIsFormOpen(false);
        form.reset();
        setSelectedFile(null);
        queryClient.invalidateQueries({ queryKey: getListMyComplaintsQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Failed to submit complaint",
          description: err.message,
          variant: "destructive",
        });
      }
    });
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case "open": return "bg-slate-200 text-slate-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      case "resolved": return "bg-green-100 text-green-800";
      default: return "bg-slate-100 text-slate-800";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case "high": return "text-red-600 bg-red-50 border-red-200";
      case "medium": return "text-orange-600 bg-orange-50 border-orange-200";
      case "low": return "text-slate-600 bg-slate-50 border-slate-200";
      default: return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Resident Dashboard</h1>
        <p className="text-slate-500 mt-1">Manage your complaints and view society notices.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">Your Complaints</h2>
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  New Complaint
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>File a New Complaint</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-4">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="Brief description of the issue" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="category"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Category</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {Object.entries(ComplaintInputCategory).map(([k, v]) => (
                                  <SelectItem key={k} value={v} className="capitalize">{k}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select priority" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {Object.entries(ComplaintInputPriority).map(([k, v]) => (
                                  <SelectItem key={k} value={v} className="capitalize">{k}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Please provide details about the issue..." 
                              className="min-h-[100px]"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="space-y-2">
                      <label className="text-sm font-medium leading-none">Photo (Optional)</label>
                      <div className="flex items-center gap-4">
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <ImageIcon className="mr-2 h-4 w-4" />
                          Choose Photo
                        </Button>
                        <span className="text-sm text-slate-500">
                          {selectedFile ? selectedFile.name : "No file selected"}
                        </span>
                        <input 
                          type="file" 
                          ref={fileInputRef} 
                          className="hidden" 
                          accept="image/*"
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              setSelectedFile(e.target.files[0]);
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                      <Button type="submit" disabled={createComplaint.isPending}>
                        {createComplaint.isPending ? "Submitting..." : "Submit Complaint"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          {complaintsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse bg-slate-50 border-0 h-32" />
              ))}
            </div>
          ) : !complaints || complaints.length === 0 ? (
            <Card className="border-dashed border-2">
              <CardContent className="flex flex-col items-center justify-center h-48 text-center">
                <p className="text-slate-500 font-medium">No complaints found</p>
                <p className="text-sm text-slate-400 mt-1">When you file a complaint, it will appear here.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {complaints.map((complaint) => (
                <Card key={complaint.id} className="overflow-hidden hover:shadow-md transition-shadow">
                  <div className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge className={getStatusColor(complaint.status)} variant="secondary">
                            {complaint.status.replace("_", " ").toUpperCase()}
                          </Badge>
                          <Badge variant="outline" className={`capitalize ${getPriorityColor(complaint.priority)}`}>
                            {complaint.priority} Priority
                          </Badge>
                          <span className="text-xs text-slate-400 capitalize px-2 border-l border-slate-200">
                            {complaint.category}
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900">{complaint.title}</h3>
                        <p className="text-sm text-slate-600 line-clamp-2">{complaint.description}</p>
                        
                        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-slate-100">
                          <div className="flex items-center text-xs text-slate-500">
                            <Clock className="mr-1 h-3 w-3" />
                            {format(new Date(complaint.createdAt), "MMM d, yyyy")}
                          </div>
                          
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="link" size="sm" className="h-auto p-0 text-primary">
                                <History className="mr-1 h-3 w-3" />
                                View History
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Complaint History</DialogTitle>
                                <DialogDescription>Timeline of updates for this complaint.</DialogDescription>
                              </DialogHeader>
                              <ScrollArea className="max-h-[400px] mt-4">
                                {complaint.history && complaint.history.length > 0 ? (
                                  <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-300 before:to-transparent">
                                    {complaint.history.map((h, i) => (
                                      <div key={h.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                        <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-100 text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                                          <div className="w-2 h-2 rounded-full bg-primary" />
                                        </div>
                                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded border border-slate-200 shadow-sm">
                                          <div className="flex items-center justify-between mb-1">
                                            <span className="font-semibold text-sm capitalize">{h.status.replace("_", " ")}</span>
                                            <time className="text-xs text-slate-500">{format(new Date(h.timestamp), "MMM d, HH:mm")}</time>
                                          </div>
                                          {h.note && <div className="text-sm text-slate-600 mt-2 bg-slate-50 p-2 rounded">{h.note}</div>}
                                          <div className="text-xs text-slate-400 mt-2">By {h.actorName || "System"}</div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-center text-sm text-slate-500 py-8">No history available yet.</p>
                                )}
                              </ScrollArea>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                      
                      {complaint.imageUrl && (
                        <div className="w-full sm:w-32 h-24 rounded-md overflow-hidden shrink-0 border border-slate-200">
                          <img src={complaint.imageUrl} alt="Complaint" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <Card className="sticky top-6 border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                Notice Board
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {noticesLoading ? (
                  <div className="p-4 space-y-4">
                    {[1, 2].map(i => <div key={i} className="h-24 bg-slate-100 animate-pulse rounded-md" />)}
                  </div>
                ) : !notices || notices.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No notices at the moment.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {notices.map((notice) => (
                      <div key={notice.id} className={`p-4 ${notice.isImportant ? 'bg-amber-50/50' : ''}`}>
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className="font-medium text-slate-900 leading-tight">
                            {notice.isImportant && <AlertTriangle className="inline-block w-4 h-4 text-amber-500 mr-1 mb-0.5" />}
                            {notice.title}
                          </h4>
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">
                            {format(new Date(notice.createdAt), "MMM d")}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap">{notice.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
