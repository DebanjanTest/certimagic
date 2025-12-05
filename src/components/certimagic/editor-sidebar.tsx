
"use client";

import { availableFonts } from '@/lib/fonts';
import type { TextField } from '@/lib/types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, ArrowRight, Palette, Trash2, Type, PlusSquare } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface EditorSidebarProps {
  activeField: TextField | undefined;
  csvHeaders: string[];
  updateField: (id: string, newProps: Partial<TextField>) => void;
  deleteField: (id: string) => void;
  previewIndex: number;
  setPreviewIndex: Dispatch<SetStateAction<number>>;
  maxPreviewIndex: number;
  csvData: Record<string, string>[];
  addField: () => void;
}

export function EditorSidebar({
  activeField,
  csvHeaders,
  updateField,
  deleteField,
  previewIndex,
  setPreviewIndex,
  maxPreviewIndex,
  csvData,
  addField,
}: EditorSidebarProps) {
  
  const handlePreviewChange = (direction: 'next' | 'prev') => {
    if (direction === 'next') {
      setPreviewIndex(i => (i < maxPreviewIndex ? i + 1 : 0));
    } else {
      setPreviewIndex(i => (i > 0 ? i - 1 : maxPreviewIndex));
    }
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Editor</CardTitle>
      </CardHeader>
      <ScrollArea className="flex-1">
        <CardContent className="h-full">
            <div className="mb-4">
                <Button onClick={addField} className="w-full">
                    <PlusSquare className="mr-2 h-4 w-4" /> Add Text Field
                </Button>
            </div>
            <Accordion type="single" collapsible defaultValue="item-1" className="w-full">
            <AccordionItem value="item-1">
                <AccordionTrigger className="text-lg font-semibold">
                <div className="flex items-center gap-2"><Palette className="w-5 h-5"/> Styling</div>
                </AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                {activeField ? (
                    <div className="space-y-4 animate-fade-in">
                        <div className="space-y-2">
                            <Label htmlFor="mapped-column">Data Column</Label>
                            <Select 
                              value={activeField.mappedColumn ?? '_none_'} 
                              onValueChange={(val) => {
                                const newValue = val === '_none_' ? null : val;
                                updateField(activeField.id, { mappedColumn: newValue });
                              }}
                            >
                                <SelectTrigger id="mapped-column"><SelectValue placeholder="Select a column" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="_none_">-- None --</SelectItem>
                                    {csvHeaders.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="font-size">Font Size</Label>
                                <Input id="font-size" type="number" value={activeField.fontSize} onChange={e => updateField(activeField.id, { fontSize: parseInt(e.target.value, 10) || 0 })} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="color">Color</Label>
                                <Input id="color" type="color" value={activeField.color} onChange={e => updateField(activeField.id, { color: e.target.value })} className="p-1"/>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="font-family">Font Family</Label>
                            <Select value={activeField.fontFamily} onValueChange={(val) => updateField(activeField.id, { fontFamily: val })}>
                                <SelectTrigger id="font-family"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                {availableFonts.map(f => <SelectItem key={f} value={f} style={{fontFamily: f}}>{f}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="text-align">Text Align</Label>
                            <Select value={activeField.align} onValueChange={(val: 'left'|'center'|'right') => updateField(activeField.id, { align: val })}>
                                <SelectTrigger id="text-align"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="left">Left</SelectItem>
                                    <SelectItem value="center">Center</SelectItem>
                                    <SelectItem value="right">Right</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="width">Width (px)</Label>
                            <Input id="width" type="number" value={activeField.width} onChange={e => updateField(activeField.id, { width: parseInt(e.target.value, 10) || 0 })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="placeholder">Placeholder</Label>
                            <Input id="placeholder" type="text" value={activeField.placeholder} onChange={e => updateField(activeField.id, { placeholder: e.target.value })} />
                        </div>

                        <Separator />

                        <Button variant="destructive" className="w-full" onClick={() => deleteField(activeField.id)}>
                            <Trash2 className="w-4 h-4 mr-2" /> Delete Field
                        </Button>
                    </div>
                ) : (
                    <div className="py-8 text-center text-muted-foreground">
                    <Type className="w-10 h-10 mx-auto mb-2" />
                    <p>Select a field to edit its properties, or add a new one.</p>
                    </div>
                )}
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
                <AccordionTrigger className="text-lg font-semibold">Data Preview</AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                    <div className="flex items-center justify-between">
                        <Button variant="outline" size="icon" onClick={() => handlePreviewChange('prev')}><ArrowLeft className="w-4 h-4" /></Button>
                        <p className="text-sm font-medium">Row {previewIndex + 1} of {maxPreviewIndex + 1}</p>
                        <Button variant="outline" size="icon" onClick={() => handlePreviewChange('next')}><ArrowRight className="w-4 h-4" /></Button>
                    </div>
                    <Separator />
                    <div className="p-4 space-y-2 text-sm border rounded-lg bg-muted/50 max-h-48 overflow-y-auto">
                        {csvData[previewIndex] ? Object.entries(csvData[previewIndex]).map(([key, value]) => (
                            <div key={key} className="grid grid-cols-3 gap-2">
                                <strong className="truncate col-span-1">{key}:</strong>
                                <span className="truncate col-span-2">{value}</span>
                            </div>
                        )) : <p>No data for this row.</p>}
                    </div>
                </AccordionContent>
            </AccordionItem>
            </Accordion>
        </CardContent>
      </ScrollArea>
    </Card>
  );
}
