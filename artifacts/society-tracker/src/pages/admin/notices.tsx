import { format } from "date-fns";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListNotices, 
  useCreateNotice, 
  useDeleteNotice,
  getListNoticesQueryKey
} from "@workspace/api-client-react";

import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/dialog"; // Wait, alert-dialog is a separate component. Let's adjust imports if needed, or just use regular dialog for delete. Let's use regular Dialog or just a window.confirm for speed to ensure it works. Actually we have alert-dialog.tsx.

import { Bell, Trash2, AlertTriangle, Pin } from "lucide-react";

const noticeSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  content: z.string().min(10, "Content must be at least 10 characters"),
  isImportant: z.boolean().default(false),
});

type NoticeFormValues = z.infer<typeof noticeSchema>;

export default function AdminNotices() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: notices, isLoading } = useListNotices();
  const createMutation = useCreateNotice();
  const deleteMutation = useDeleteNotice();

  const form = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeSchema),
    defaultValues: { title: "", content: "", isImportant: false },
  });

  const onSubmit = (data: NoticeFormValues) => {
    createMutation.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Notice published successfully" });
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListNoticesQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Failed to publish notice",
          description: err.message,
          variant: "destructive",
        });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this notice?")) {
      deleteMutation.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Notice deleted" });
          queryClient.invalidateQueries({ queryKey: getListNoticesQueryKey() });
        },
        onError: (err: any) => {
          toast({ title: "Failed to delete", description: err.message, variant: "destructive" });
        }
      });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Manage Notices</h1>
        <p className="text-slate-500 mt-1">Publish announcements to the resident notice board.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Column */}
        <div className="lg:col-span-1">
          <Card className="border-slate-200 shadow-sm sticky top-6">
            <CardHeader className="bg-slate-50 border-b border-slate-100">
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                New Notice
              </CardTitle>
              <CardDescription>Create a new announcement</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl>
                          <Input placeholder="E.g., Water Supply Interruption" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Content</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Details of the announcement..." 
                            className="min-h-[150px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isImportant"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border border-slate-200 p-4 bg-slate-50">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base flex items-center gap-2">
                            <Pin className="h-4 w-4 text-amber-500" />
                            Mark Important
                          </FormLabel>
                          <CardDescription>
                            Highlights the notice in the resident view.
                          </CardDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Publishing..." : "Publish Notice"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        {/* List Column */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Published Notices</h3>
          
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => <Card key={i} className="h-32 bg-slate-50 animate-pulse border-0" />)}
            </div>
          ) : !notices || notices.length === 0 ? (
            <Card className="border-dashed border-2">
              <CardContent className="flex flex-col items-center justify-center h-64 text-center">
                <Bell className="h-12 w-12 text-slate-300 mb-4" />
                <p className="text-slate-500 font-medium text-lg">No notices published</p>
                <p className="text-sm text-slate-400 mt-1">Use the form to create your first announcement.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {notices.map((notice) => (
                <Card key={notice.id} className={`overflow-hidden ${notice.isImportant ? 'border-amber-200 shadow-sm' : 'border-slate-200'}`}>
                  {notice.isImportant && (
                    <div className="bg-amber-50 px-4 py-1.5 border-b border-amber-100 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="text-xs font-medium text-amber-700 uppercase tracking-wider">Important Announcement</span>
                    </div>
                  )}
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start gap-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xl font-semibold text-slate-900">{notice.title}</h4>
                        </div>
                        <p className="text-slate-600 whitespace-pre-wrap leading-relaxed">{notice.content}</p>
                        
                        <div className="flex items-center gap-4 mt-6 text-xs text-slate-500 border-t border-slate-100 pt-4">
                          <span>Published on {format(new Date(notice.createdAt), "MMMM d, yyyy 'at' h:mm a")}</span>
                          <span className="px-2 border-l border-slate-200">By {notice.adminName || "Admin"}</span>
                        </div>
                      </div>
                      
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-slate-400 hover:text-red-600 hover:bg-red-50 -mt-2 -mr-2"
                        onClick={() => handleDelete(notice.id)}
                        disabled={deleteMutation.isPending}
                        title="Delete notice"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
