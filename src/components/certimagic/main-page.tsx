
"use client";

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import type { TextField, Project } from '@/lib/types';
import { Logo } from '@/components/icons/logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, FileText, Image as ImageIcon, Sparkles, Upload, X, LogIn, LogOut } from 'lucide-react';
import Papa from 'papaparse';
import { EditorCanvas } from './editor-canvas';
import { EditorSidebar } from './editor-sidebar';
import jsPDF from 'jspdf';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { loadFont } from '@/lib/fonts';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, query, getDocs, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProjectList } from './project-list';

type Step = "template" | "data" | "design" | "generate" | "projects";

export function MainPage() {
  const [step, setStep] = useState<Step>("template");
  const [template, setTemplate] = useState<{ url: string; file: File; width: number; height: number } | null>(null);
  const [csvData, setCsvData] = useState<Record<string, string>[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [fields, setFields] = useState<TextField[]>([]);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [outputFormat, setOutputFormat] = useState<'png' | 'jpeg' | 'pdf'>('png');
  const [projectNameTemplate, setProjectNameTemplate] = useState('{name}-certificate');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const { toast } = useToast();
  
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  const placeholderImage = PlaceHolderImages.find(p => p.id === 'cert-template-1');

  useEffect(() => {
    loadFont('Inter');
  }, [])
  
  const fetchProjects = useCallback(async () => {
    if (!user || !firestore) {
      setProjects([]);
      setIsLoadingProjects(false);
      return;
    }
    setIsLoadingProjects(true);
    try {
      const projectsRef = collection(firestore, `users/${user.uid}/projects`);
      const q = query(projectsRef);
      const querySnapshot = await getDocs(q);
      const userProjects: Project[] = [];
      querySnapshot.forEach(docSnap => {
        const data = docSnap.data();
        userProjects.push({ 
          id: docSnap.id, 
          ...data,
          createdAt: data.createdAt as Timestamp,
        } as Project)
      });
      setProjects(userProjects.sort((a, b) => {
        if (a.createdAt?.toMillis && b.createdAt?.toMillis) {
          return b.createdAt.toMillis() - a.createdAt.toMillis();
        }
        return 0;
      }));
    } catch (error: any) {
      console.error("Error fetching projects: ", error);
      toast({ variant: 'destructive', title: 'Error', description: `Could not fetch your saved projects: ${error.message}` });
    } finally {
      setIsLoadingProjects(false);
    }
  }, [user, firestore, toast]);

  useEffect(() => {
    if(user && !isUserLoading) {
      fetchProjects();
    } else if (!user && !isUserLoading) {
      setProjects([]);
      setIsLoadingProjects(false);
    }
  }, [user, isUserLoading, fetchProjects]);
  
  const handleLogin = async () => {
    if (!auth) {
        toast({ variant: "destructive", title: "Authentication service not ready."});
        return;
    }
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: 'Success', description: 'You are now signed in.' });
      setStep("template"); 
    } catch (error: any) {
      console.error("Authentication error: ", error);
      toast({ 
          variant: 'destructive', 
          title: 'Authentication Failed', 
          description: error.message || 'Could not sign in with Google.' 
      });
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      toast({ title: 'Signed Out', description: 'You have been successfully signed out.' });
      resetProject();
      setStep("template");
    } catch (error: any) {
      console.error("Sign out error: ", error);
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Could not sign out.' });
    }
  };

  const handleTemplateUpload = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        setTemplate({ url, file, width: img.width, height: img.height });
        setStep("data");
      };
      img.onerror = () => {
        toast({ variant: 'destructive', title: 'Invalid Image', description: 'Could not load the image file.' });
      }
      img.src = url;
    } else {
      toast({ variant: 'destructive', title: 'Invalid File', description: 'Please upload a valid image file (PNG, JPG).' });
    }
  };

  const handleCsvUpload = (file: File) => {
    if (file && (file.type === 'text/csv' || file.name.endsWith('.csv'))) {
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data.length > 0 && results.meta.fields) {
            setCsvData(results.data);
            setCsvHeaders(results.meta.fields);
            setStep("design");
          } else {
            toast({ variant: 'destructive', title: 'Invalid CSV', description: 'Could not parse CSV file or file is empty.' });
          }
        },
      });
    } else {
      toast({ variant: 'destructive', title: 'Invalid File', description: 'Please upload a valid CSV file.' });
    }
  };
  
  const addField = useCallback(() => {
    if (!template) return;
    const newField: TextField = {
      id: `field-${Date.now()}`,
      x: template.width / 2 - 150,
      y: template.height / 2,
      width: 300,
      placeholder: "New Text Field",
      fontSize: 48,
      fontFamily: 'Inter',
      color: '#000000',
      align: 'center',
      mappedColumn: null
    };
    setFields(prev => [...prev, newField]);
    setActiveFieldId(newField.id);
  }, [template]);

  const updateField = useCallback((id: string, newProps: Partial<TextField>) => {
    if (newProps.fontFamily) {
        loadFont(newProps.fontFamily);
    }
    setFields(fields => fields.map(f => f.id === id ? { ...f, ...newProps } : f));
  }, []);

  const deleteField = useCallback((id: string) => {
    setFields(fields => fields.filter(f => f.id !== id));
    if (activeFieldId === id) {
      setActiveFieldId(null);
    }
  }, [activeFieldId]);
  
  const activeField = useMemo(() => fields.find(f => f.id === activeFieldId), [fields, activeFieldId]);

  const resetProject = () => {
    if (template) {
        URL.revokeObjectURL(template.url);
    }
    setStep("template");
    setTemplate(null);
    setCsvData([]);
    setCsvHeaders([]);
    setFields([]);
    setActiveFieldId(null);
    setPreviewIndex(0);
    setIsGenerating(false);
    setGenerationProgress(0);
  }

  const generateSingleCertificate = useCallback(async (
    templateUrl: string,
    dataRow: Record<string, string>,
    localFields: TextField[],
    dimensions: {width: number, height: number}
  ): Promise<Blob | null> => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Could not get canvas context");
      
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
  
      const uniqueFonts = [...new Set(localFields.map(f => f.fontFamily))];
      await Promise.all(uniqueFonts.map(font => loadFont(font)));
  
      const templateImage = new window.Image();
      templateImage.crossOrigin = "anonymous";
      templateImage.src = templateUrl;
      await new Promise((resolve, reject) => {
          templateImage.onload = resolve;
          templateImage.onerror = reject;
      });
  
      ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
  
      for (const field of localFields) {
        const text = field.mappedColumn ? dataRow[field.mappedColumn] || '' : field.placeholder;
        ctx.font = `${field.fontSize}px "${field.fontFamily}"`;
        ctx.fillStyle = field.color;
        ctx.textAlign = field.align;
    
        let x = field.x;
        if (field.align === 'center') x += field.width / 2;
        if (field.align === 'right') x += field.width;
    
        const words = text.split(' ');
        let line = '';
        let currentY = field.y + (field.fontSize * 0.25);
    
        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + ' ';
          const metrics = ctx.measureText(testLine);
          const testWidth = metrics.width;
          if (testWidth > field.width && n > 0) {
            ctx.fillText(line.trim(), x, currentY);
            line = words[n] + ' ';
            currentY += field.fontSize * 1.2;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line.trim(), x, currentY);
      }
  
    if (outputFormat === 'pdf') {
        const pdf = new jsPDF({
            orientation: dimensions.width > dimensions.height ? 'l' : 'p',
            unit: 'px',
            format: [dimensions.width, dimensions.height]
        });
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, dimensions.width, dimensions.height);
        return pdf.output('blob');
    } else {
        return new Promise(resolve => canvas.toBlob(resolve, `image/${outputFormat}`, 0.95));
    }
  }, [outputFormat]);

  const blobToDataURL = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
  };
  
  const handleGenerateAndSave = async () => {
    if (!template || csvData.length === 0 || !firestore) {
      toast({ variant: "destructive", title: "Missing data", description: "Template and CSV data are required." });
      return;
    }
    if (!user) {
      toast({ variant: "destructive", title: "Not Logged In", description: "You must be logged in to save projects." });
      return;
    }
  
    setIsGenerating(true);
    setGenerationProgress(0);
  
    let successCount = 0;
    const total = csvData.length;
  
    for (let i = 0; i < total; i++) {
        const row = csvData[i];
        try {
            const blob = await generateSingleCertificate(template.url, row, fields, {width: template.width, height: template.height});
            if (blob) {
                const dataUrl = await blobToDataURL(blob);
                const projectName = projectNameTemplate.replace(/\{([^}]+)\}/g, (_, key) => String(row[key.trim()] || key).replace(/[/\\?%*:|"<>]/g, '-'));
                
                await addDoc(collection(firestore, `users/${user.uid}/projects`), {
                    userId: user.uid,
                    name: projectName,
                    format: outputFormat,
                    dataUrl: dataUrl,
                    createdAt: serverTimestamp()
                });
                successCount++;
            }
            setGenerationProgress(((i + 1) / total) * 100);
        } catch (err: any) {
            toast({ variant: "destructive", title: `Error on row ${i+1}`, description: err.message });
            break; 
        }
    }
    
    setIsGenerating(false);
    toast({ title: "Generation Complete!", description: `${successCount} of ${total} certificates have been saved to your projects.` });
    await fetchProjects();
    setStep("projects");
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!user || !firestore) return;
    try {
        await deleteDoc(doc(firestore, `users/${user.uid}/projects`, projectId));
        toast({ title: "Project Deleted", description: "The project has been successfully removed."});
        setProjects(prev => prev.filter(p => p.id !== projectId));
    } catch (error: any) {
        toast({ variant: "destructive", title: "Error", description: `Could not delete the project: ${error.message}`});
    }
  }

  const canGoToStep = (targetStep: Step): boolean => {
    if (isGenerating) return false;
    switch(targetStep) {
        case "template": return true;
        case "data": return !!template;
        case "design": return !!template && csvData.length > 0;
        case "generate": return !!template && csvData.length > 0;
        case "projects": return !!user;
        default: return false;
    }
  }

  const handleStepClick = (targetStep: Step) => {
    if (canGoToStep(targetStep)) {
      setStep(targetStep);
    } else {
        if (targetStep === 'projects' && !user) {
            toast({ title: 'Authentication Required', description: 'Please sign in to view your projects.'});
        } else if (targetStep !== 'template') {
            toast({ title: 'Complete Previous Steps', description: 'Please complete the previous steps to continue.'});
        }
    }
  }

  const renderContent = () => {
    switch (step) {
      case "template":
        return <FileUploadStep title="Upload Certificate Template" description="Start by uploading your certificate design. PNG or JPG format." onFileSelect={handleTemplateUpload} accept="image/png, image/jpeg" icon={<ImageIcon className="w-12 h-12 text-muted-foreground" />} exampleImage={placeholderImage?.imageUrl} />;
      case "data":
        return <FileUploadStep title="Import Your Data" description="Upload a CSV file with the recipient data. The first row should contain headers." onFileSelect={handleCsvUpload} accept=".csv" icon={<FileText className="w-12 h-12 text-muted-foreground" />} />;
      case "design":
        if (!template) return null;
        return (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 h-full md:h-[calc(100vh-220px)]">
            <EditorCanvas templateImage={template.url} fields={fields} activeFieldId={activeFieldId} setFields={setFields} setActiveFieldId={setActiveFieldId} previewData={csvData[previewIndex]} templateDimensions={{width: template.width, height: template.height}} />
            <EditorSidebar activeField={activeField} csvHeaders={csvHeaders} updateField={updateField} deleteField={deleteField} previewIndex={previewIndex} setPreviewIndex={setPreviewIndex} maxPreviewIndex={csvData.length -1} csvData={csvData} addField={addField} />
          </div>
        );
      case "generate":
        return <GenerationStep />;
      case "projects":
        return <ProjectList projects={projects} isLoading={isLoadingProjects} reload={fetchProjects} onDelete={handleDeleteProject} />;
      default:
        return null;
    }
  };

  const GenerationStep = () => (
    <Card className="max-w-2xl mx-auto animate-fade-in">
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Download className="w-6 h-6 text-primary"/>Finalize and Generate</CardTitle>
            <CardDescription>Configure the output settings for your certificates. They will be saved to your projects.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="space-y-2">
                <Label htmlFor="fileName">Project Naming Convention</Label>
                <Input id="fileName" value={projectNameTemplate} onChange={e => setProjectNameTemplate(e.target.value)} />
                <p className="text-sm text-muted-foreground">Use column headers in curly braces, e.g., `{"{name}-certificate"}`.</p>
            </div>
            <div className="space-y-2">
                <Label htmlFor="format">Output Format</Label>
                <Select value={outputFormat} onValueChange={(v: 'png'|'jpeg'|'pdf') => setOutputFormat(v)}>
                    <SelectTrigger id="format"><SelectValue placeholder="Select format" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="png">PNG</SelectItem>
                        <SelectItem value="jpeg">JPG</SelectItem>
                        <SelectItem value="pdf">PDF</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            {isGenerating ? (
                <div className="space-y-2">
                    <Label>Generating & Saving...</Label>
                    <Progress value={generationProgress} />
                    <p className="text-sm text-center text-muted-foreground">{Math.round(generationProgress)}% Complete</p>
                </div>
            ) : (
                <Button onClick={handleGenerateAndSave} className="w-full" size="lg" disabled={isGenerating || !user}>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate & Save {csvData.length} Certificates
                </Button>
            )}
            {!user && <p className="text-sm text-center text-destructive">Please sign in to generate and save projects.</p>}
        </CardContent>
    </Card>
  );

  return (
    <div className="flex flex-col min-h-screen bg-muted/20">
      <header className="flex items-center justify-between p-4 bg-background border-b">
        <div className="flex items-center gap-3">
          <Logo className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight font-headline">CertiMagic</h1>
        </div>
        <div className="flex items-center gap-4">
            {step !== "template" && !isGenerating && (
                <Button variant="ghost" onClick={resetProject}>
                    <X className="w-4 h-4 mr-2" />
                    New Project
                </Button>
            )}
            {isUserLoading ? (
                <Button variant="outline" disabled>Loading...</Button>
            ) : user ? (
                <Button variant="outline" onClick={handleLogout}><LogOut className="mr-2 h-4 w-4" /> Sign Out</Button>
            ) : (
                <Button onClick={handleLogin}><LogIn className="mr-2 h-4 w-4" /> Sign in with Google</Button>
            )}
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6 flex flex-col">
        <div className="w-full max-w-7xl mx-auto">
            <Tabs value={step} onValueChange={(v) => handleStepClick(v as Step)} className="flex flex-col">
                <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
                    <TabsList>
                        <TabsTrigger value="template" disabled={!canGoToStep("template")}>Template</TabsTrigger>
                        <TabsTrigger value="data" disabled={!canGoToStep("data")}>Data</TabsTrigger>
                        <TabsTrigger value="design" disabled={!canGoToStep("design")}>Design</TabsTrigger>
                        <TabsTrigger value="generate" disabled={!canGoToStep("generate")}>Generate</TabsTrigger>
                    </TabsList>
                    {user && (
                         <TabsList>
                            <TabsTrigger value="projects" disabled={!canGoToStep("projects")}>My Projects</TabsTrigger>
                         </TabsList>
                    )}
                </div>
                <TabsContent value={step} className="mt-8 flex-1">
                    {renderContent()}
                </TabsContent>
            </Tabs>
        </div>
      </main>
    </div>
  );
}

function FileUploadStep({ title, description, onFileSelect, accept, icon, exampleImage }: { title: string; description: string; onFileSelect: (file: File) => void; accept: string; icon: React.ReactNode, exampleImage?: string }) {
  const [dragging, setDragging] = useState(false);
  const {toast} = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };
  
  const handleExampleSelect = async (imageUrl: string) => {
    try {
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        const fileName = imageUrl.substring(imageUrl.lastIndexOf('/') + 1) || 'template.jpg';
        const file = new File([blob], fileName, { type: blob.type });
        onFileSelect(file);
    } catch (error) {
        console.error("Error fetching example image:", error);
        toast({ variant: 'destructive', title: "Error", description: "Could not load the example image. Please try again or upload your own file."});
    }
  }

  return (
    <Card className="max-w-2xl mx-auto animate-fade-in">
      <CardHeader className="text-center">
        <CardTitle className="text-3xl">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div 
          className={`relative flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg transition-colors ${dragging ? 'border-primary bg-primary/10' : 'border-border'}`}
          onDragEnter={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          {icon}
          <p className="mt-4 font-semibold text-lg">Drag & drop your file here</p>
          <p className="text-sm text-muted-foreground">or</p>
          <Button variant="outline" asChild className="mt-2">
            <Label htmlFor="file-upload" className="cursor-pointer">
              <Upload className="w-4 h-4 mr-2" />
              Browse File
            </Label>
          </Button>
          <Input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept={accept} />
        </div>
        {exampleImage && (
          <div className="space-y-3">
            <p className="text-sm font-medium text-center text-muted-foreground">Or use an example template:</p>
            <button onClick={() => handleExampleSelect(exampleImage)} className="w-full block overflow-hidden border rounded-lg shadow-sm group">
              <Image src={exampleImage} alt="Example template" width={1100} height={850} className="object-cover w-full transition-transform duration-300 group-hover:scale-105"/>
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

    