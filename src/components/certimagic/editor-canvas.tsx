"use client";

import Image from 'next/image';
import type { Dispatch, SetStateAction } from 'react';
import { useRef, useState, useCallback, useEffect } from 'react';
import type { TextField } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Hand } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface EditorCanvasProps {
  templateImage: string;
  fields: TextField[];
  activeFieldId: string | null;
  setFields: Dispatch<SetStateAction<TextField[]>>;
  setActiveFieldId: Dispatch<SetStateAction<string | null>>;
  addField: (x: number, y: number) => void;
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
  addField,
  previewData,
  templateDimensions
}: EditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [scale, setScale] = useState(1);
  const isDragging = useRef(false);
  const { toast } = useToast();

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
    // A small delay to ensure container is rendered and has a width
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
    
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / scale;
      const y = (e.clientY - rect.top) / scale;
      
      if (x < 0 || y < 0 || x > templateDimensions.width || y > templateDimensions.height) {
          toast({ variant: 'destructive', title: "Out of bounds", description: "Cannot add field outside the template."});
          return;
      }
      
      addField(x, y);
    }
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
        <Card className="flex items-center justify-center w-full h-full p-2 sm:p-4 bg-muted/50">
            <div className="w-full aspect-video animate-pulse bg-muted rounded-lg"/>
        </Card>
    )
  }

  return (
    <div className="w-full max-w-full mx-auto" >
      <div 
        ref={containerRef} 
        className="relative w-full shadow-lg cursor-crosshair bg-background" 
        onClick={handleCanvasClick} 
        onMouseMove={handleMouseMove} 
        onMouseUp={handleMouseUp} 
        onMouseLeave={handleMouseUp} 
        style={canvasStyle}
      >
        <div className="absolute inset-0" onClick={handleWrapperClick}>
            <Image src={templateImage} alt="Certificate Template" fill={true} style={{objectFit: "contain"}} priority />

            {fields.map(field => {
              const text = previewData && field.mappedColumn ? previewData[field.mappedColumn] || '' : field.placeholder;

              return (
                <div
                  key={field.id}
                  className={cn(
                      "absolute p-1 border border-transparent cursor-move group draggable-field",
                      { "border-dashed border-primary bg-primary/10": field.id === activeFieldId }
                  )}
                  style={{
                      left: field.x * scale,
                      top: field.y * scale,
                      width: field.width * scale,
                      fontFamily: `"${field.fontFamily}", sans-serif`,
                      fontSize: field.fontSize * scale,
                      lineHeight: 1,
                      color: field.color,
                      textAlign: field.align,
                      whiteSpace: 'nowrap',
                      transform: 'translateY(-50%)' // Center vertically on the y-coordinate
                  }}
                  onMouseDown={e => handleMouseDown(e, field.id)}
                  onClick={(e) => {
                      e.stopPropagation();
                      setActiveFieldId(field.id);
                  }}
                >
                  {text}
                  {field.id === activeFieldId && <Hand className="absolute top-0 right-0 w-3 h-3 p-0.5 text-white transform translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
