
import type { Timestamp } from 'firebase/firestore';

export type TextField = {
  id: string;
  x: number;
  y: number;
  width: number;
  placeholder: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: 'left' | 'center' | 'right';
  mappedColumn: string | null;
};

export type Project = {
  id: string;
  userId: string;
  name: string;
  format: 'png' | 'jpeg' | 'pdf';
  dataUrl: string;
  createdAt: Timestamp; 
}

    