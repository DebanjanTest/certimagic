export type TextField = {
  id: string;
  x: number;
  y: number;
  width: number;
  text: string;
  placeholder: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: 'left' | 'center' | 'right';
  mappedColumn: string | null;
};
