
"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import type { TextField } from '@/lib/types';
import { Logo } from '@/components/icons/logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, FileText, Image as ImageIcon, Sparkles, Upload, X, ArrowLeft } from 'lucide-react';
import Papa from 'papaparse';
import { EditorCanvas } from './editor-canvas';
import { EditorSidebar } from './editor-sidebar';
import jsPDF from 'jspdf';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { loadFont } from '@/lib/fonts';
import JSZip from 'jszip';


type Step = "template" | "data" | "design" | "generate";

export function MainPage() {
  const [step, setStep] = useState<Step>("template");
  const [template, setTemplate] = useState<{ url: string; file: File; width: number; height: number } | null>(null);
  const [csvData, setCsvData] = useState<Record<string, string>[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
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
    loadFont('Inter');
  }, [])
  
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
          templateImage.onerror = (e) => reject(new Error('Failed to load template image.'));
      });
  
      ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
  
      for (const field of localFields) {
        const text = (field.mappedColumn && dataRow[field.mappedColumn]) || field.placeholder || '';
        ctx.font = `${field.fontSize}px "${field.fontFamily}"`;
        ctx.fillStyle = field.color;
        ctx.textAlign = field.align;
    
        let x = field.x;
        if (field.align === 'center') x += field.width / 2;
        if (field.align === 'right') x += field.width;

        const words = text.split(' ');
        let line = '';
        const lines: string[] = [];

        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            if (metrics.width > field.width && n > 0) {
                lines.push(line.trim());
                line = words[n] + ' ';
            } else {
                line = testLine;
            }
        }
        lines.push(line.trim());

        const lineHeight = field.fontSize * 1.2;
        const totalTextHeight = (lines.length -1) * lineHeight;
        
        let startY = field.y - totalTextHeight / 2;

        lines.forEach((l, i) => {
            ctx.fillText(l, x, startY + (i * lineHeight));
        });
      }
  
    return new Promise(resolve => canvas.toBlob(resolve, `image/${outputFormat === 'pdf' ? 'png' : outputFormat}`, 0.95));
  }, [outputFormat]);
  
  const handleGenerateAndDownload = async () => {
    if (!template || csvData.length === 0) {
      toast({ variant: "destructive", title: "Missing data", description: "Template and CSV data are required." });
      return;
    }
  
    setIsGenerating(true);
    setGenerationProgress(0);
    const total = csvData.length;
    let successCount = 0;
  
    if (outputFormat === 'pdf') {
      const pdf = new jsPDF({
        orientation: template.width > template.height ? 'l' : 'p',
        unit: 'px',
        format: [template.width, template.height]
      });

      for (let i = 0; i < csvData.length; i++) {
        const row = csvData[i];
        try {
          const blob = await generateSingleCertificate(template.url, row, fields, { width: template.width, height: template.height });
          if (blob) {
            const dataUrl = await new Promise<string>(r => {
              const reader = new FileReader();
              reader.onload = () => r(reader.result as string);
              reader.readAsDataURL(blob);
            });
            if (i > 0) pdf.addPage();
            pdf.addImage(dataUrl, 'PNG', 0, 0, template.width, template.height);
            successCount++;
          }
        } catch (err: any) {
          console.error(`Failed to generate certificate for row ${i + 1}:`, err);
          toast({ variant: "destructive", title: `Error on row ${i + 1}`, description: err.message });
        }
        setGenerationProgress(((i + 1) / total) * 100);
      }
      pdf.save('certificates.pdf');

    } else {
      const zip = new JSZip();
      const promises = csvData.map(async (row, i) => {
        try {
          const blob = await generateSingleCertificate(template.url, row, fields, { width: template.width, height: template.height });
          if (blob) {
            const fileName = fileNameTemplate.replace(/\{([^}]+)\}/g, (_, key) => String(row[key.trim()] || key).replace(/[/\\?%*:|"<>]/g, '-'));
            zip.file(`${fileName}.${outputFormat}`, blob);
            successCount++;
          }
        } catch (err: any) {
          console.error(`Failed to generate certificate for row ${i + 1}:`, err);
          toast({ variant: "destructive", title: `Error on row ${i + 1}`, description: err.message });
        }
        setGenerationProgress(((i + 1) / total) * 100);
      });

      await Promise.all(promises);

      if (successCount > 0) {
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(zipBlob);
        link.download = 'certificates.zip';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
      }
    }
  
    toast({ title: "Download Complete!", description: `${successCount} of ${total} certificates were processed for download.` });
    setIsGenerating(false);
  };


  const renderContent = () => {
    if (isGenerating) {
        return <GenerationProgress total={csvData.length} progress={generationProgress} />;
    }

    switch (step) {
      case "template":
        return <FileUploadStep title="1. Upload Certificate Template" description="Start by uploading your certificate design (PNG or JPG)." onFileSelect={handleTemplateUpload} accept="image/png, image/jpeg" icon={<ImageIcon className="w-12 h-12 text-muted-foreground" />} exampleImage={placeholderImage?.imageUrl} />;
      
      case "data":
        return <FileUploadStep title="2. Import Your Data" description="Upload a CSV file with recipient data. The first row must be headers." onFileSelect={handleCsvUpload} accept=".csv" icon={<FileText className="w-12 h-12 text-muted-foreground" />} onBack={() => setStep('template')} />;
      
      case "design":
        if (!template) return null;
        return (
            <div className="animate-fade-in">
                <div className="flex justify-between items-center mb-4">
                    <Button variant="outline" onClick={() => setStep('data')}><ArrowLeft className="w-4 h-4 mr-2"/>Back</Button>
                    <h2 className="text-2xl font-bold text-center">3. Design & Preview</h2>
                    <Button onClick={() => setStep('generate')}>Generate<Sparkles className="w-4 h-4 ml-2"/></Button>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 h-full">
                    <EditorCanvas templateImage={template.url} fields={fields} activeFieldId={activeFieldId} setFields={setFields} setActiveFieldId={setActiveFieldId} previewData={csvData[previewIndex]} templateDimensions={{width: template.width, height: template.height}} />
                    <EditorSidebar activeField={activeField} csvHeaders={csvHeaders} updateField={updateField} deleteField={deleteField} previewIndex={previewIndex} setPreviewIndex={setPreviewIndex} maxPreviewIndex={csvData.length -1} csvData={csvData} addField={addField} />
                </div>
            </div>
        );
      
      case "generate":
        return <GenerationStep 
            onBack={() => setStep('design')}
            fileNameTemplate={fileNameTemplate}
            setFileNameTemplate={setFileNameTemplate}
            outputFormat={outputFormat}
            setOutputFormat={setOutputFormat}
            handleGenerateAndDownload={handleGenerateAndDownload}
            isGenerating={isGenerating}
            csvDataLength={csvData.length}
            csvHeaders={csvHeaders}
        />;
      
      default:
        return null;
    }
  };
  
  return (
    <div className="flex flex-col min-h-screen bg-muted/20">
      <header className="flex items-center justify-between p-4 bg-background border-b">
        <div className="flex items-center gap-3">
          <Logo className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight font-headline">CertiMagic</h1>
        </div>
        <div className="flex items-center gap-4">
            {step !== "template" && !isGenerating && (
                <Button variant="outline" onClick={resetProject}>
                    <X className="w-4 h-4 mr-2" />
                    New Project
                </Button>
            )}
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6">
        <div className="w-full max-w-7xl mx-auto">
            {renderContent()}
        </div>
      </main>
    </div>
  );
}

function FileUploadStep({ title, description, onFileSelect, accept, icon, exampleImage, onBack }: { title: string; description: string; onFileSelect: (file: File) => void; accept: string; icon: React.ReactNode, exampleImage?: string, onBack?: () => void }) {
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
        const response = await fetch(imageUrl, { headers: { 'Cache-Control': 'no-cache' } });
        if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
        const blob = await response.blob();
        const fileName = imageUrl.substring(imageUrl.lastIndexOf('/') + 1).split('?')[0] || 'template.jpg';
        const file = new File([blob], fileName, { type: blob.type });
        onFileSelect(file);
    } catch (error) {
        console.error("Error fetching example image:", error);
        toast({ variant: 'destructive', title: "Error", description: "Could not load the example image. Please try again or upload your own file."});
    }
  }

  return (
    <Card className="max-w-2xl mx-auto animate-fade-in">
      <CardHeader className="text-center relative">
        {onBack && <Button variant="ghost" size="icon" className="absolute left-4 top-1/2 -translate-y-1/2" onClick={onBack}><ArrowLeft/></Button>}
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

function GenerationStep({ 
    onBack, 
    fileNameTemplate, 
    setFileNameTemplate, 
    outputFormat, 
    setOutputFormat, 
    handleGenerateAndDownload, 
    isGenerating, 
    csvDataLength,
    csvHeaders
}: { 
    onBack: () => void; 
    fileNameTemplate: string; 
    setFileNameTemplate: (v: string) => void; 
    outputFormat: 'png' | 'jpeg' | 'pdf'; 
    setOutputFormat: (v: 'png' | 'jpeg' | 'pdf') => void; 
    handleGenerateAndDownload: () => void; 
    isGenerating: boolean; 
    csvDataLength: number;
    csvHeaders: string[];
}) {
    const nameInputRef = useRef<HTMLInputElement>(null);

    const addVariable = (variable: string) => {
        const input = nameInputRef.current;
        if (!input) return;

        const start = input.selectionStart ?? 0;
        const end = input.selectionEnd ?? 0;
        const value = input.value;
        const newValue = `${value.substring(0, start)}{${variable}}${value.substring(end)}`;
        
        setFileNameTemplate(newValue);
        
        // Focus and set cursor position after the inserted variable
        setTimeout(() => {
            input.focus();
            const newCursorPos = start + variable.length + 2;
            input.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);
    }
    
    return (
    <Card className="max-w-2xl mx-auto animate-fade-in">
        <CardHeader className="relative">
            <Button variant="ghost" size="icon" className="absolute left-4 top-1/2 -translate-y-1/2" onClick={onBack}><ArrowLeft/></Button>
            <CardTitle className="flex items-center gap-2 justify-center"><Download className="w-6 h-6 text-primary"/>4. Finalize and Generate</CardTitle>
            <CardDescription className="text-center">Configure the output settings and generate your certificates. Files will be bundled in a single ZIP archive (or a multi-page PDF).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
            <div className="space-y-2">
                <Label htmlFor="fileName">File Naming Convention</Label>
                <Input id="fileName" ref={nameInputRef} value={fileNameTemplate} onChange={e => setFileNameTemplate(e.target.value)} disabled={outputFormat === 'pdf'} />
                <p className="text-sm text-muted-foreground">Use column headers in curly braces, e.g., `{"{name}-certificate"}`. Disabled for PDF output.</p>
                <div className="flex flex-wrap gap-2 pt-2">
                    {csvHeaders.map(header => (
                        <Button key={header} variant="outline" size="sm" onClick={() => addVariable(header)} disabled={outputFormat === 'pdf'}>
                            {`{${header}}`}
                        </Button>
                    ))}
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="format">Output Format</Label>
                <Select value={outputFormat} onValueChange={(v: 'png'|'jpeg'|'pdf') => setOutputFormat(v)}>
                    <SelectTrigger id="format"><SelectValue placeholder="Select format" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="png">PNG (Zip)</SelectItem>
                        <SelectItem value="jpeg">JPG (Zip)</SelectItem>
                        <SelectItem value="pdf">PDF (Single file)</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <Button onClick={handleGenerateAndDownload} className="w-full" size="lg" disabled={isGenerating}>
                <Sparkles className="w-5 h-5 mr-2" />
                Generate & Download {csvDataLength} Certificates
            </Button>
        </CardContent>
    </Card>
  );
}

function GenerationProgress({ total, progress }: { total: number, progress: number }) {
    return (
        <Card className="max-w-2xl mx-auto animate-fade-in">
            <CardHeader>
                <CardTitle className="text-center">Generating Certificates</CardTitle>
                <CardDescription className="text-center">Please wait while we generate your files. This may take a moment.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <Progress value={progress} />
                <p className="text-sm text-center text-muted-foreground">{Math.round(progress)}% Complete ({Math.round((progress / 100) * total)} of {total})</p>
            </CardContent>
        </Card>
    );
}

    