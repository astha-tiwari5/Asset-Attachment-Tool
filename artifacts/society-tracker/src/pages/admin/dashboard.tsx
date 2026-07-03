import { useState } from "react";
import { format } from "date-fns";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetDashboardStats, 
  useListComplaints,
  useGetComplaint,
  useUpdateComplaintStatus,
  getListComplaintsQueryKey,
  getGetComplaintQueryKey,
  getGetDashboardStatsQueryKey
} from "@workspace/api-client-react";
import { 
  ComplaintStatusUpdateStatus, 
  ComplaintStatusUpdatePriority,
  ComplaintCategory,
  ComplaintStatus,
  ComplaintPriority
} from "@workspace/api-client-react";

import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { 
  AlertCircle, CheckCircle2, CircleDashed, Clock, 
  Filter, Search, User, Mail, Calendar, ArrowRight
} from "lucide-react";

const updateSchema = z.object({
  status: z.nativeEnum(ComplaintStatusUpdateStatus).optional(),
  priority: z.nativeEnum(ComplaintStatusUpdatePriority).optional(),
  note: z.string().optional(),
});

type UpdateFormValues = z.infer<typeof updateSchema>;

export default function AdminDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Filters
  const [category, setCategory] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [priority, setPriority] = useState<string>("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  
  // Detail Panel
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data: stats } = useGetDashboardStats();
  const { data: complaints, isLoading: complaintsLoading } = useListComplaints({
    category: category || undefined,
    status: status || undefined,
    priority: priority || undefined,
    overdueOnly: overdueOnly ? "true" : undefined
  });

  const { data: selectedComplaint } = useGetComplaint(selectedId as number, {
    query: {
      enabled: !!selectedId,
      queryKey: getGetComplaintQueryKey(selectedId as number)
    }
  });

  const updateMutation = useUpdateComplaintStatus();

  const updateForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateSchema),
    defaultValues: { status: undefined, priority: undefined, note: "" },
  });

  // Effect to sync form with selected complaint
  if (selectedComplaint && !updateForm.getValues("status")) {
    updateForm.reset({
      status: selectedComplaint.status as any,
      priority: selectedComplaint.priority as any,
      note: ""
    });
  }

  const handleUpdate = (data: UpdateFormValues) => {
    if (!selectedId) return;
    
    updateMutation.mutate({ id: selectedId, data }, {
      onSuccess: () => {
        toast({ title: "Complaint updated successfully" });
        updateForm.reset({ note: "" }); // keep status/priority but clear note
        queryClient.invalidateQueries({ queryKey: getGetComplaintQueryKey(selectedId) });
        queryClient.invalidateQueries({ queryKey: getListComplaintsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Update failed",
          description: err.message,
          variant: "destructive",
        });
      }
    });
  };

  const getStatusBadge = (s: string) => {
    switch(s) {
      case "open": return <Badge className="bg-slate-100 text-slate-800 hover:bg-slate-200">Open</Badge>;
      case "in_progress": return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200">In Progress</Badge>;
      case "resolved": return <Badge className="bg-green-100 text-green-800 hover:bg-green-200">Resolved</Badge>;
      default: return <Badge variant="outline">{s}</Badge>;
    }
  };

  const getPriorityBadge = (p: string) => {
    switch(p) {
      case "high": return <Badge variant="outline" className="border-red-200 text-red-700 bg-red-50">High</Badge>;
      case "medium": return <Badge variant="outline" className="border-orange-200 text-orange-700 bg-orange-50">Medium</Badge>;
      case "low": return <Badge variant="outline" className="border-slate-200 text-slate-700 bg-slate-50">Low</Badge>;
      default: return null;
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-[1400px] mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
        <p className="text-slate-500 mt-1">Overview and management of society maintenance complaints.</p>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between space-y-0 pb-2">
                <p className="text-sm font-medium text-slate-500">Total Open</p>
                <CircleDashed className="h-4 w-4 text-slate-400" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{stats.totalOpen}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between space-y-0 pb-2">
                <p className="text-sm font-medium text-slate-500">In Progress</p>
                <Clock className="h-4 w-4 text-blue-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{stats.totalInProgress}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between space-y-0 pb-2">
                <p className="text-sm font-medium text-slate-500">Overdue</p>
                <AlertCircle className="h-4 w-4 text-red-500" />
              </div>
              <div className="text-2xl font-bold text-red-600">{stats.totalOverdue}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between space-y-0 pb-2">
                <p className="text-sm font-medium text-slate-500">Resolved</p>
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{stats.totalResolved}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters and Table */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50 border-b border-slate-100 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5 text-slate-500" />
            Complaints Management
          </CardTitle>
          
          <div className="flex flex-wrap items-center gap-3">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[140px] h-9 bg-white">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {Object.values(ComplaintStatus).map(s => (
                  <SelectItem key={s} value={s} className="capitalize">{s.replace("_", " ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-[140px] h-9 bg-white">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.values(ComplaintCategory).map(c => (
                  <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger className="w-[140px] h-9 bg-white">
                <SelectValue placeholder="All Priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {Object.values(ComplaintPriority).map(p => (
                  <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center space-x-2 bg-white border border-slate-200 rounded-md px-3 h-9">
              <Switch id="overdue" checked={overdueOnly} onCheckedChange={setOverdueOnly} />
              <Label htmlFor="overdue" className="text-sm font-normal text-slate-600 cursor-pointer">Overdue only</Label>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow>
                  <TableHead className="w-[100px] px-6">ID</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Resident</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right px-6">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {complaintsLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10 text-slate-500">Loading complaints...</TableCell>
                  </TableRow>
                ) : !complaints || complaints.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10 text-slate-500">No complaints found matching the filters.</TableCell>
                  </TableRow>
                ) : (
                  complaints.map((c) => (
                    <TableRow 
                      key={c.id} 
                      className={`hover:bg-slate-50 cursor-pointer ${c.isOverdue ? 'bg-red-50/30' : ''}`}
                      onClick={() => {
                        setSelectedId(c.id);
                        updateForm.reset(); // clear previous form state
                      }}
                    >
                      <TableCell className="font-medium px-6 text-slate-500">#{c.id}</TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {c.isOverdue && <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />}
                          <span className="line-clamp-1">{c.title}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm">{c.residentName}</span>
                          <span className="text-xs text-slate-500">{c.residentEmail}</span>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize text-slate-600">{c.category}</TableCell>
                      <TableCell>{getPriorityBadge(c.priority)}</TableCell>
                      <TableCell>{getStatusBadge(c.status)}</TableCell>
                      <TableCell className="text-sm text-slate-500 whitespace-nowrap">
                        {format(new Date(c.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Detail Panel Sheet */}
      <Sheet open={!!selectedId} onOpenChange={(o) => !o && setSelectedId(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-0 border-l border-slate-200">
          {selectedComplaint ? (
            <>
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex-shrink-0">
                <SheetHeader className="text-left space-y-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-slate-500">Complaint #{selectedComplaint.id}</span>
                    {selectedComplaint.isOverdue && (
                      <Badge variant="destructive" className="text-[10px]">Overdue</Badge>
                    )}
                  </div>
                  <SheetTitle className="text-xl">{selectedComplaint.title}</SheetTitle>
                  <SheetDescription className="text-slate-600 mt-2">
                    {selectedComplaint.description}
                  </SheetDescription>
                </SheetHeader>
              </div>

              <ScrollArea className="flex-1 p-6">
                <div className="space-y-8">
                  {/* Meta Info */}
                  <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 flex items-center"><User className="mr-1 h-3 w-3" /> Resident</span>
                      <p className="text-sm font-medium">{selectedComplaint.residentName}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 flex items-center"><Mail className="mr-1 h-3 w-3" /> Contact</span>
                      <p className="text-sm font-medium truncate" title={selectedComplaint.residentEmail || ''}>{selectedComplaint.residentEmail}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 flex items-center"><Calendar className="mr-1 h-3 w-3" /> Created</span>
                      <p className="text-sm font-medium">{format(new Date(selectedComplaint.createdAt), "MMM d, HH:mm")}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-slate-500 flex items-center"><Filter className="mr-1 h-3 w-3" /> Category</span>
                      <p className="text-sm font-medium capitalize">{selectedComplaint.category}</p>
                    </div>
                  </div>

                  {/* Photo */}
                  {selectedComplaint.imageUrl && (
                    <div>
                      <h3 className="text-sm font-medium text-slate-900 mb-3">Attached Photo</h3>
                      <div className="rounded-md border border-slate-200 overflow-hidden bg-slate-100">
                        <img src={selectedComplaint.imageUrl} alt="Complaint" className="w-full max-h-64 object-contain" />
                      </div>
                    </div>
                  )}

                  {/* Update Form */}
                  <div>
                    <h3 className="text-sm font-medium text-slate-900 mb-3 border-b border-slate-100 pb-2">Update Status</h3>
                    <Form {...updateForm}>
                      <form onSubmit={updateForm.handleSubmit(handleUpdate)} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={updateForm.control}
                            name="status"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Status</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select status" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {Object.values(ComplaintStatusUpdateStatus).map(s => (
                                      <SelectItem key={s} value={s} className="capitalize">{s.replace("_", " ")}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={updateForm.control}
                            name="priority"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Priority</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select priority" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {Object.values(ComplaintStatusUpdatePriority).map(p => (
                                      <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={updateForm.control}
                          name="note"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">Admin Note (Internal/History)</FormLabel>
                              <FormControl>
                                <Textarea placeholder="Add a note about this update..." className="min-h-[80px]" {...field} />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <div className="flex justify-end">
                          <Button type="submit" disabled={updateMutation.isPending}>
                            {updateMutation.isPending ? "Updating..." : "Save Update"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </div>

                  {/* History */}
                  <div>
                    <h3 className="text-sm font-medium text-slate-900 mb-4 border-b border-slate-100 pb-2">History Timeline</h3>
                    <div className="space-y-6 relative before:absolute before:inset-0 before:ml-2.5 before:-translate-x-px before:h-full before:w-0.5 before:bg-slate-200">
                      {selectedComplaint.history?.map((h) => (
                        <div key={h.id} className="relative pl-8">
                          <div className="absolute left-0 top-1.5 w-5 h-5 rounded-full border-2 border-white bg-slate-300 shadow-sm" />
                          <div className="bg-white border border-slate-100 rounded-md p-3 shadow-sm">
                            <div className="flex justify-between items-start mb-1">
                              <div>
                                <span className="font-semibold text-sm capitalize">{h.status.replace("_", " ")}</span>
                                <span className="text-xs text-slate-500 ml-2">by {h.actorName || "System"}</span>
                              </div>
                              <span className="text-xs text-slate-400">{format(new Date(h.timestamp), "MMM d, HH:mm")}</span>
                            </div>
                            {h.note && <p className="text-sm text-slate-600 mt-1.5 bg-slate-50 p-2 rounded">{h.note}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-slate-500">
              Loading details...
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
