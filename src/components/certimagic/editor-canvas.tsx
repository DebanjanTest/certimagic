"use client";

import Image from 'next/image';
import type { Dispatch, SetStateAction } from 'react';
import { useRef, useState, useCallback, useEffect } from 'react';
import type { TextField } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Hand } from 'lucide-react';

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

  const updateScale = useCallback(() => {
    if (containerRef.current && templateDimensions.width > 0) {
      const newScale = containerRef.current.offsetWidth / templateDimensions.width;
      setScale(newScale);
    }
  }, [templateDimensions.width]);

  useEffect(() => {
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [updateScale]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const x = (e.clientX - rect.left) / scale;
            const y = (e.clientY - rect.top) / scale;
            addField(x, y);
        }
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>, fieldId: string) => {
    e.stopPropagation();
    setActiveFieldId(fieldId);
    const field = fields.find(f => f.id === fieldId);
    if (field) {
        const rect = e.currentTarget.getBoundingClientRect();
        setDragState({
            fieldId,
            offsetX: (e.clientX - rect.left) / scale,
            offsetY: (e.clientY - rect.top) / scale,
        });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / scale - dragState.offsetX;
      const y = (e.clientY - rect.top) / scale - dragState.offsetY;

      setFields(prev =>
        prev.map(f =>
          f.id === dragState.fieldId ? { ...f, x: Math.round(x), y: Math.round(y) } : f
        )
      );
    }
  };

  const handleMouseUp = () => {
    setDragState(null);
  };
  
  const handleWrapperClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // If the click is on the background, not on a field
    if (e.target === e.currentTarget) {
      setActiveFieldId(null);
    }
  };

  return (
    <Card className="flex items-center justify-center w-full h-full p-4 overflow-auto bg-muted/50">
        <div ref={containerRef} className="relative shadow-lg cursor-crosshair" onClick={handleCanvasClick} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp} style={{ width: '100%', aspectRatio: `${templateDimensions.width} / ${templateDimensions.height}` }}>
        <Image src={templateImage} alt="Certificate Template" layout="fill" objectFit="contain" />

        <div className="absolute inset-0" onClick={handleWrapperClick}>
            {fields.map(field => {
            const text = previewData && field.mappedColumn ? previewData[field.mappedColumn] || '' : field.placeholder;

            return (
                <div
                key={field.id}
                className={cn(
                    "absolute p-1 border border-transparent cursor-move group",
                    { "border-dashed border-primary bg-primary/10": field.id === activeFieldId }
                )}
                style={{
                    left: field.x * scale,
                    top: field.y * scale,
                    width: field.width * scale,
                    fontFamily: field.fontFamily,
                    fontSize: field.fontSize * scale,
                    color: field.color,
                    textAlign: field.align,
                }}
                onMouseDown={e => handleMouseDown(e, field.id)}
                onClick={(e) => e.stopPropagation()} // Prevent canvas click when clicking a field
                >
                {text}
                {field.id === activeFieldId && <Hand className="absolute top-0 right-0 w-3 h-3 p-0.5 text-white transform translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />}
                </div>
            );
            })}
        </div>
      </div>
    </Card>
  );
}
