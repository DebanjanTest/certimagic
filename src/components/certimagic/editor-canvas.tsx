
"use client";

import type { Dispatch, SetStateAction } from 'react';
import { useRef, useState, useCallback, useEffect } from 'react';
import type { TextField } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Hand } from 'lucide-react';
import { loadFont } from '@/lib/fonts';

interface EditorCanvasProps {
  templateImage: string;
  fields: TextField[];
  activeFieldId: string | null;
  setFields: Dispatch<SetStateAction<TextField[]>>;
  setActiveFieldId: Dispatch<SetStateAction<string | null>>;
  previewData: Record<string, string> | null;
  templateDimensions: { width: number; height: number };
}

interface DragState {
  fieldId: string;
  offsetX: number;
  offsetY: number;
}

export function EditorCanvas({
  templateImage,
  fields,
  activeFieldId,
  setFields,
  setActiveFieldId,
  previewData,
  templateDimensions
}: EditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [scale, setScale] = useState(1);
  const isDragging = useRef(false);

  const updateScale = useCallback(() => {
    if (containerRef.current && templateDimensions.width > 0) {
      const parentWidth = containerRef.current.offsetWidth;
      if (parentWidth > 0) {
        const newScale = parentWidth / templateDimensions.width;
        setScale(newScale);
      }
    }
  }, [templateDimensions.width]);
  
  useEffect(() => {
    const timer = setTimeout(updateScale, 50);
    window.addEventListener('resize', updateScale);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateScale);
    };
  }, [updateScale]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging.current) {
        isDragging.current = false;
        return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('.draggable-field')) {
      return;
    }
    setActiveFieldId(null);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>, fieldId: string) => {
    e.stopPropagation();
    setActiveFieldId(fieldId);
    
    const field = fields.find(f => f.id === fieldId);
    if (!field) return;

    setDragState({
        fieldId,
        offsetX: e.clientX,
        offsetY: e.clientY,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState && containerRef.current) {
        e.preventDefault();
        isDragging.current = true;
        const dx = e.clientX - dragState.offsetX;
        const dy = e.clientY - dragState.offsetY;

        setFields(prev =>
            prev.map(f =>
                f.id === dragState.fieldId ? { 
                    ...f, 
                    x: Math.round(f.x + dx / scale), 
                    y: Math.round(f.y + dy / scale) 
                } : f
            )
        );

        setDragState(prev => prev ? {...prev, offsetX: e.clientX, offsetY: e.clientY} : null);
    }
  };

  const handleMouseUp = () => {
    if (isDragging.current) {
      setTimeout(() => isDragging.current = false, 0);
    }
    setDragState(null);
  };
  
  const handleWrapperClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (!target.closest('.draggable-field') && !isDragging.current) {
      setActiveFieldId(null);
    }
  };
  
  const canvasStyle = {
    width: '100%',
    paddingTop: `${(templateDimensions.height / templateDimensions.width) * 100}%`,
  }

  if (!templateDimensions.width || !templateDimensions.height) {
    return (
        <Card className="flex items-center justify-center w-full h-full min-h-[400px] p-2 sm:p-4 bg-muted/50">
            <div className="w-full aspect-video animate-pulse bg-muted rounded-lg"/>
        </Card>
    )
  }

  return (
    <div className="w-full max-w-full mx-auto" >
      <div 
        ref={containerRef} 
        className="relative w-full shadow-lg bg-background rounded-lg overflow-hidden" 
        onClick={handleCanvasClick} 
        onMouseMove={handleMouseMove} 
        onMouseUp={handleMouseUp} 
        onMouseLeave={handleMouseUp} 
        style={canvasStyle}
      >
        <div className="absolute inset-0" onClick={handleWrapperClick}>
            <PreviewCanvas
                templateImage={templateImage}
                fields={fields}
                previewData={previewData}
                templateDimensions={templateDimensions}
            />
            
            {fields.map(field => (
                <div
                  key={field.id}
                  className={cn(
                      "absolute p-1 border border-dashed cursor-move group draggable-field",
                      { "border-primary bg-primary/10": field.id === activeFieldId }
                  )}
                  style={{
                      left: field.x * scale,
                      top: field.y * scale,
                      width: field.width * scale,
                      height: (field.fontSize * 1.2 * 1.5) * scale, // Approximation for height
                      transform: 'translateY(-50%)',
                  }}
                  onMouseDown={e => handleMouseDown(e, field.id)}
                  onClick={(e) => {
                      e.stopPropagation();
                      setActiveFieldId(field.id);
                  }}
                >
                  {field.id === activeFieldId && <Hand className="absolute top-0 right-0 w-3 h-3 p-0.5 text-white transform translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />}
                </div>
            ))}
        </div>
      </div>
    </div>
  );
}

interface PreviewCanvasProps {
    templateImage: string;
    fields: TextField[];
    previewData: Record<string, string> | null;
    templateDimensions: { width: number; height: number };
}

function PreviewCanvas({ templateImage, fields, previewData, templateDimensions }: PreviewCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const drawCanvas = useCallback(async () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx || !templateImage) return;

        canvas.width = templateDimensions.width;
        canvas.height = templateDimensions.height;

        const uniqueFonts = [...new Set(fields.map(f => f.fontFamily))];
        await Promise.all(uniqueFonts.map(font => loadFont(font)));
        
        const image = new window.Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

            fields.forEach(field => {
                const text = (previewData && field.mappedColumn ? previewData[field.mappedColumn] : field.placeholder) || '';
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
                const totalTextHeight = (lines.length - 1) * lineHeight;
                
                let startY = field.y - totalTextHeight / 2;

                lines.forEach((l, i) => {
                    ctx.fillText(l, x, startY + (i * lineHeight));
                });
            });
        };
        image.onerror = () => {
            console.error("Failed to load image for canvas preview.");
        }
        image.src = templateImage;
      }, [templateImage, fields, previewData, templateDimensions]);
      
      useEffect(() => {
        drawCanvas();
      }, [drawCanvas])

      return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
}
