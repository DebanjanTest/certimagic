
'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { Project } from '@/lib/types';
import { Download, FileText, Image as ImageIcon, RefreshCw, Trash2 } from 'lucide-react';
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
} from "@/components/ui/alert-dialog"


interface ProjectListProps {
  projects: Project[];
  isLoading: boolean;
  reload: () => void;
  onDelete: (projectId: string) => void;
}

export function ProjectList({ projects, isLoading, reload, onDelete }: ProjectListProps) {

  const handleDownload = (project: Project) => {
    const link = document.createElement('a');
    link.href = project.dataUrl;
    link.download = `${project.name}.${project.format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>My Saved Projects</CardTitle>
            <CardDescription>Here are all the certificates you have generated and saved.</CardDescription>
        </div>
        <Button variant="outline" size="icon" onClick={reload} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[60vh]">
          <div className="space-y-4">
            {isLoading ? (
                Array.from({length: 5}).map((_, i) => <ProjectSkeleton key={i}/>)
            ) : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center p-8 h-[40vh] border-2 border-dashed rounded-lg">
                <FileText className="w-16 h-16 text-muted-foreground mb-4"/>
                <h3 className="text-lg font-semibold">No Projects Found</h3>
                <p className="text-muted-foreground">You haven't saved any certificates yet. Go to the 'Generate' tab to create some!</p>
              </div>
            ) : (
                projects.map(project => (
                    <div key={project.id} className="flex items-center justify-between p-3 border rounded-lg bg-background hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                            <ImageIcon className="h-6 w-6 text-primary shrink-0"/>
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold truncate" title={project.name}>{project.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    Created on: {project.createdAt?.toDate ? project.createdAt.toDate().toLocaleDateString() : 'Just now'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Button variant="secondary" size="sm" onClick={() => handleDownload(project)}>
                                <Download className="mr-2 h-4 w-4"/>
                                Download {project.format.toUpperCase()}
                            </Button>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="destructive" size="sm"><Trash2 className="mr-2 h-4 w-4"/>Delete</Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        This action cannot be undone. This will permanently delete your project file.
                                    </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => onDelete(project.id)}>
                                        Continue
                                    </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function ProjectSkeleton() {
    return (
        <div className="flex items-center justify-between p-3 border rounded-lg bg-background">
            <div className="flex items-center gap-4">
                <Skeleton className="h-8 w-8 rounded-md"/>
                <div className="space-y-2">
                    <Skeleton className="h-4 w-[250px]"/>
                    <Skeleton className="h-3 w-[150px]"/>
                </div>
            </div>
            <div className="flex items-center gap-2">
                <Skeleton className="h-9 w-28"/>
                <Skeleton className="h-9 w-24"/>
            </div>
        </div>
    )
}

    