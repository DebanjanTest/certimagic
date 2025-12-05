
"use client";

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import type { TextField } from '@/lib/types';
import { Logo } from '@/components/icons/logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Download, FileText, Image as ImageIcon, Sparkles, Upload, Wand2, X } from 'lucide-react';
import Papa from 'papaparse';
import { EditorCanvas } from './editor-canvas';
import { EditorSidebar } from './editor-sidebar';
import JSZip from 'jszip';
import jsPDF from 'jspdf';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { loadFont } from '@/lib/fonts';

type Step = 1 | 2 | 3 | 4;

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
  const [fileNameTemplate, setFileNameTemplate] = useState('{name}-certificate');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const { toast } = useToast();

  const placeholderImage = PlaceHolderImages.find(p => p.id === 'cert-template-1');

  useEffect(() => {
    // Preload default font
    loadFont('Inter');
  }, [])
  
  const handleTemplateUpload = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        setTemplate({ url, file, width: img.width, height: img.height });
        setStep(2);
        // Do not revoke object URL here, it's needed for the canvas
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
      x: template.width / 2 - 150, // Center horizontally
      y: template.height / 2, // Center vertically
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

  const renderCurrentStep = () => {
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
      default:
        return null;
    }
  };
  
  const drawCertificate = async (
      canvas: HTMLCanvasElement,
      templateImage: HTMLImageElement,
      dataRow: Record<string, string>
  ) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Could not get canvas context");
      
      canvas.width = templateImage.width;
      canvas.height = templateImage.height;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);

      const uniqueFonts = [...new Set(fields.map(f => f.fontFamily))];
      await Promise.all(uniqueFonts.map(font => loadFont(font)));

      for (const field of fields) {
          const text = field.mappedColumn ? dataRow[field.mappedColumn] || '' : field.placeholder;
          
          ctx.font = `${field.fontSize}px "${field.fontFamily}"`;
          ctx.fillStyle = field.color;
          ctx.textAlign = field.align;

          let x = field.x;
          if (field.align === 'center') x += field.width / 2;
          if (field.align === 'right') x += field.width;

          const words = text.split(' ');
          let line = '';
          let currentY = field.y + (field.fontSize * 0.25); // Baseline adjustment for better centering

          for(let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > field.width && n > 0) {
              ctx.fillText(line, x, currentY);
              line = words[n] + ' ';
              currentY += field.fontSize * 1.2; // Use line height of 1.2
            } else {
              line = testLine;
            }
          }
          ctx.fillText(line, x, currentY);
      }
  };

  const handleGenerate = async () => {
    if (!template || csvData.length === 0) {
        toast({ variant: "destructive", title: "Missing data", description: "Template or CSV data is missing." });
        return;
    }
    setIsGenerating(true);
    setGenerationProgress(0);

    const image = new window.Image();
    image.crossOrigin = "anonymous";
    try {
        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = (err) => reject(new Error(`Failed to load template image. ${err.toString()}`));
            image.src = template.url;
        });
    } catch (e: any) {
        toast({ variant: "destructive", title: "Image Load Error", description: e.message });
        setIsGenerating(false);
        return;
    }

    const total = csvData.length;
    
    try {
        const certificatePromises = csvData.map((row, i) => {
            return new Promise<{ name: string; blob: Blob }>(async (resolve, reject) => {
                try {
                    const canvas = document.createElement('canvas');
                    await drawCertificate(canvas, image, row);

                    const fileName = fileNameTemplate.replace(/\{([^}]+)\}/g, (_, key) => String(row[key.trim()] || key).replace(/[/\\?%*:|"<>]/g, '-')) + `.${outputFormat}`;
                    
                    let fileBlob: Blob | null = null;

                    if (outputFormat === 'pdf') {
                        const pdf = new jsPDF({ 
                            orientation: template.width > template.height ? 'l' : 'p', 
                            unit: 'px', 
                            format: [template.width, template.height] 
                        });
                        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, template.width, template.height);
                        fileBlob = pdf.output('blob');
                    } else {
                        fileBlob = await new Promise(resolveBlob => canvas.toBlob(resolveBlob, `image/${outputFormat}`, 0.9));
                    }

                    if (fileBlob) {
                        // Update progress after each successful generation
                        setGenerationProgress(progress => progress + (1 / total) * 100);
                        resolve({ name: fileName, blob: fileBlob });
                    } else {
                        reject(new Error(`Failed to generate blob for row ${i + 1}`));
                    }
                } catch(err) {
                    reject(err);
                }
            });
        });

        const generatedFiles = await Promise.all(certificatePromises);

        if (generatedFiles.length > 0) {
            const zip = new JSZip();
            for (const file of generatedFiles) {
                zip.file(file.name, file.blob);
            }

            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(zipBlob);
            link.download = 'CertiMagic_Certificates.zip';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            toast({ title: "Success!", description: `${total} certificates have been generated and downloaded.` });
        } else {
            toast({ variant: "destructive", title: "No Files Generated", description: "Could not generate any certificate files." });
        }

    } catch (e: any) {
        toast({ variant: "destructive", title: "Generation Error", description: `An error occurred: ${e.message}` });
    } finally {
        setIsGenerating(false);
    }
  };
  
  const canGoToStep = (targetStep: Step): boolean => {
    if (isGenerating) return false;
    if (targetStep < step) return true;
    if (targetStep === 1) return true;
    if (targetStep === 2 && template) return true;
    if ((targetStep === 3 || targetStep === 4) && template && csvData.length > 0) return true;
    return false;
  }

  const handleStepClick = (targetStep: Step) => {
    if (canGoToStep(targetStep)) {
      setStep(targetStep);
    }
  }

  const GenerationStep = () => (
    <Card className="max-w-2xl mx-auto animate-fade-in">
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Download className="w-6 h-6 text-primary"/>Finalize and Generate</CardTitle>
            <CardDescription>Configure the output settings for your certificates.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="space-y-2">
                <Label htmlFor="fileName">File Naming Convention</Label>
                <Input id="fileName" value={fileNameTemplate} onChange={e => setFileNameTemplate(e.target.value)} />
                <p className="text-sm text-muted-foreground">Use column headers in curly braces, e.g., `{"{name}-certificate"}`.</p>
            </div>
            <div className="space-y-2">
                <Label htmlFor="format">Output Format</Label>
                <Select value={outputFormat} onValueChange={(v: 'png'|'jpeg'|'pdf') => setOutputFormat(v)}>
                    <SelectTrigger id="format">
                        <SelectValue placeholder="Select format" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="png">PNG</SelectItem>
                        <SelectItem value="jpeg">JPG</SelectItem>
                        <SelectItem value="pdf">PDF</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            {isGenerating ? (
                <div className="space-y-2">
                    <Label>Generating...</Label>
                    <Progress value={generationProgress} />
                    <p className="text-sm text-center text-muted-foreground">{Math.round(generationProgress)}% Complete</p>
                </div>
            ) : (
                <Button onClick={handleGenerate} className="w-full" size="lg" disabled={isGenerating}>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate {csvData.length} Certificates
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
        <div>
            {step > 1 && !isGenerating && (
                <Button variant="ghost" onClick={resetProject}>
                    <X className="w-4 h-4 mr-2" />
                    Reset Project
                </Button>
            )}
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6 flex flex-col">
        <div className="w-full max-w-7xl mx-auto mb-6">
            <div className="flex items-center justify-center gap-4">
                {step > 1 && step < 4 && <Button variant="outline" size="sm" onClick={() => setStep(prev => prev > 1 ? (prev - 1) as Step : 1)} disabled={isGenerating}><ArrowLeft className="w-4 h-4 mr-2"/>Back</Button>}
                <ol className="flex items-center w-full max-w-3xl">
                    {[ "Template", "Data", "Design", "Generate"].map((name, index) => {
                        const stepNumber = index + 1 as Step;
                        const isCompleted = step > stepNumber;
                        const isCurrent = step === stepNumber;
                        const isClickable = canGoToStep(stepNumber);

                        return (
                             <li key={name} className="relative flex items-center justify-center w-full text-sm font-medium">
                                <div className="flex items-center w-full">
                                    <button
                                      onClick={() => handleStepClick(stepNumber)}
                                      disabled={!isClickable}
                                      className={`flex items-center justify-center w-10 h-10 rounded-full shrink-0 transition-colors z-10 ${isCurrent ? 'bg-primary text-primary-foreground' : isCompleted ? 'bg-primary/80 text-primary-foreground' : 'bg-muted text-muted-foreground'} ${isClickable ? 'cursor-pointer hover:bg-primary/90' : 'cursor-not-allowed'}`}
                                    >
                                        {isCompleted ? <Wand2 className="w-5 h-5" /> : stepNumber}
                                    </button>
                                    <div className={`flex-1 h-1 ${index < 3 ? 'w-full' : ''}`} style={{ backgroundColor: isCompleted ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}></div>
                                </div>
                                <span className="absolute top-12 text-center w-24 text-xs text-muted-foreground">{name}</span>
                            </li>
                        );
                    })}
                </ol>
                {step === 3 && <Button onClick={() => setStep(4)} disabled={isGenerating}>Next<Sparkles className="w-4 h-4 ml-2"/></Button>}
            </div>
        </div>

        <div className="w-full max-w-7xl mx-auto mt-12 flex-1">
            {renderCurrentStep()}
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
    

    

    

    

    