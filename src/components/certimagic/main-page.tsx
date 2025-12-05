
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
import { ArrowLeft, Download, FileText, Image as ImageIcon, Sparkles, Upload, Wand2, X, List, LogIn, LogOut } from 'lucide-react';
import Papa from 'papaparse';
import { EditorCanvas } from './editor-canvas';
import { EditorSidebar } from './editor-sidebar';
import jsPDF from 'jspdf';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { loadFont } from '@/lib/fonts';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProjectList } from './project-list';

type Step = 1 | 2 | 3 | 4 | 5;

export function MainPage() {
  const [step, setStep] = useState<Step>(1);
  const [template, setTemplate] = useState<{ url: string; file: File; width: number; height: number } | null>(null);
  const [csvData, setCsvData] = useState<Record<string, string>[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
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
  const { user, loading: userLoading } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);

  const placeholderImage = PlaceHolderImages.find(p => p.id === 'cert-template-1');

  useEffect(() => {
    loadFont('Inter');
  }, [])
  
  const fetchProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      return;
    };
    setIsLoadingProjects(true);
    try {
      const projectsRef = collection(firestore, `users/${user.uid}/projects`);
      const q = query(projectsRef, where("userId", "==", user.uid));
      const querySnapshot = await getDocs(q);
      const userProjects = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
      setProjects(userProjects);
    } catch (error) {
      console.error("Error fetching projects: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch your saved projects.' });
    }
    setIsLoadingProjects(false);
  }, [user, firestore, toast]);

  useEffect(() => {
    if(step === 5) {
      fetchProjects();
    }
  }, [step, fetchProjects]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: 'Success', description: 'You are now signed in.' });
    } catch (error) {
      console.error("Authentication error: ", error);
      toast({ variant: 'destructive', title: 'Authentication Failed', description: 'Could not sign in with Google.' });
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({ title: 'Signed Out', description: 'You have been successfully signed out.' });
    } catch (error) {
      console.error("Sign out error: ", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not sign out.' });
    }
  };

  const handleTemplateUpload = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        setTemplate({ url, file, width: img.width, height: img.height });
        setStep(2);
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
      setCsvFile(file);
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data.length > 0 && results.meta.fields) {
            setCsvData(results.data);
            setCsvHeaders(results.meta.fields);
            setStep(3);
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
    setStep(1);
    setTemplate(null);
    setCsvData([]);
    setCsvHeaders([]);
    setCsvFile(null);
    setFields([]);
    setActiveFieldId(null);
    setPreviewIndex(0);
    setIsGenerating(false);
    setGenerationProgress(0);
  }

  const generateSingleCertificate = useCallback(async (
    templateImage: HTMLImageElement,
    dataRow: Record<string, string>,
    localFields: TextField[]
  ): Promise<string | null> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Could not get canvas context");
  
    canvas.width = templateImage.width;
    canvas.height = templateImage.height;
  
    const uniqueFonts = [...new Set(localFields.map(f => f.fontFamily))];
    await Promise.all(uniqueFonts.map(font => loadFont(font)));
  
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
          ctx.fillText(line, x, currentY);
          line = words[n] + ' ';
          currentY += field.fontSize * 1.2;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, x, currentY);
    }
  
    if (outputFormat === 'pdf') {
      const pdf = new jsPDF({
        orientation: templateImage.width > templateImage.height ? 'l' : 'p',
        unit: 'px',
        format: [templateImage.width, templateImage.height]
      });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, templateImage.width, templateImage.height);
      return pdf.output('datauristring');
    } else {
      return canvas.toDataURL(`image/${outputFormat}`, 0.9);
    }
  }, [outputFormat]);
  
  const handleGenerateAndSave = async () => {
    if (!template || csvData.length === 0) {
      toast({ variant: "destructive", title: "Missing data", description: "Template or CSV data is missing." });
      return;
    }
    if (!user) {
      toast({ variant: "destructive", title: "Not Logged In", description: "You must be logged in to save projects." });
      return;
    }
  
    setIsGenerating(true);
    setGenerationProgress(0);
  
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.src = template.url;
    await new Promise(r => image.onload=r);
  
    const total = csvData.length;
    let successCount = 0;
  
    for (let i = 0; i < total; i++) {
        const row = csvData[i];
        try {
            const dataUrl = await generateSingleCertificate(image, row, fields);
            if (dataUrl) {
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
            // Continue with next item
        }
    }
    
    setIsGenerating(false);
    toast({ title: "Generation Complete!", description: `${successCount} of ${total} certificates have been saved to your projects.` });
    setStep(5);
  };

  const canGoToStep = (targetStep: Step): boolean => {
    if (isGenerating) return false;
    if (targetStep < step) return true;
    if (targetStep === 1) return true;
    if (targetStep === 2 && template) return true;
    if (targetStep === 3 && template && csvData.length > 0) return true;
    if (targetStep === 4 && template && csvData.length > 0) return true;
    if (targetStep === 5 && user) return true;
    return false;
  }

  const handleStepClick = (targetStep: Step) => {
    if (canGoToStep(targetStep)) {
      setStep(targetStep);
    }
  }

  const renderContent = () => {
    if (!user && step > 1 && step < 5) {
        return <AuthWall />;
    }
    switch (step) {
      case 1:
        return <FileUploadStep title="Upload Certificate Template" description="Start by uploading your certificate design. PNG or JPG format." onFileSelect={handleTemplateUpload} accept="image/png, image/jpeg" icon={<ImageIcon className="w-12 h-12 text-muted-foreground" />} exampleImage={placeholderImage?.imageUrl} />;
      case 2:
        return <FileUploadStep title="Import Your Data" description="Upload a CSV file with the recipient data. The first row should contain headers." onFileSelect={handleCsvUpload} accept=".csv" icon={<FileText className="w-12 h-12 text-muted-foreground" />} />;
      case 3:
        if (!template) return null;
        return (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 h-full md:h-[calc(100vh-220px)]">
            <EditorCanvas templateImage={template.url} fields={fields} activeFieldId={activeFieldId} setFields={setFields} setActiveFieldId={setActiveFieldId} previewData={csvData[previewIndex]} templateDimensions={{width: template.width, height: template.height}} />
            <EditorSidebar activeField={activeField} csvHeaders={csvHeaders} updateField={updateField} deleteField={deleteField} previewIndex={previewIndex} setPreviewIndex={setPreviewIndex} maxPreviewIndex={csvData.length -1} csvData={csvData} addField={addField} />
          </div>
        );
      case 4:
        return <GenerationStep />;
      case 5:
        return <ProjectList projects={projects} isLoading={isLoadingProjects} reload={fetchProjects}/>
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
                <Button onClick={handleGenerateAndSave} className="w-full" size="lg" disabled={isGenerating}>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate & Save {csvData.length} Certificates
                </Button>
            )}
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
            {step > 1 && !isGenerating && (
                <Button variant="ghost" onClick={resetProject}>
                    <X className="w-4 h-4 mr-2" />
                    Reset Project
                </Button>
            )}
            {!userLoading && (
              user ? (
                <Button variant="outline" onClick={handleLogout}><LogOut className="mr-2 h-4 w-4" /> Sign Out</Button>
              ) : (
                <Button onClick={handleLogin}><LogIn className="mr-2 h-4 w-4" /> Sign in with Google</Button>
              )
            )}
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6 flex flex-col">
        <Tabs value={step.toString()} onValueChange={(v) => handleStepClick(parseInt(v, 10) as Step)} className="w-full max-w-7xl mx-auto">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="1" disabled={!canGoToStep(1)}>Template</TabsTrigger>
            <TabsTrigger value="2" disabled={!canGoToStep(2)}>Data</TabsTrigger>
            <TabsTrigger value="3" disabled={!canGoToStep(3)}>Design</TabsTrigger>
            <TabsTrigger value="4" disabled={!canGoToStep(4)}>Generate</TabsTrigger>
          </TabsList>
           {user && <TabsList className="grid w-full grid-cols-1 mb-6">
             <TabsTrigger value="5" disabled={!canGoToStep(5)}>My Projects</TabsTrigger>
            </TabsList>}
          <div className="mt-8 flex-1">
            {renderContent()}
          </div>
        </Tabs>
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

function AuthWall() {
  const { user, loading } = useUser();
  const auth = useAuth();
  const { toast } = useToast();

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: 'Success', description: 'You are now signed in.' });
    } catch (error) {
      console.error("Authentication error: ", error);
      toast({ variant: 'destructive', title: 'Authentication Failed', description: 'Could not sign in with Google.' });
    }
  };

  if (loading) {
    return <Card className="max-w-md mx-auto text-center p-8"><CardTitle>Loading...</CardTitle></Card>
  }
  
  return (
    <Card className="max-w-md mx-auto text-center p-8">
      <CardHeader>
        <CardTitle>Authentication Required</CardTitle>
        <CardDescription>
          Please sign in to continue. Saving and managing projects requires an account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={handleLogin} size="lg">
          <LogIn className="mr-2 h-4 w-4" /> Sign in with Google
        </Button>
      </CardContent>
    </Card>
  )
}

    