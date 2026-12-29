/** La marca que llevan los documentos de una conexión de práctica en su contenido y en su nombre (FEL-C8). */
export const MARCA_DE_PRACTICA = 'PRACTICA-SIN-VALIDEZ-FISCAL';

const limpio = (texto: string) => texto.replace(/[^A-Za-z0-9-]/g, '');

export function nombreDelArchivoDeFactura(
  { serie, numero, esDePractica }: { serie: string | null; numero: string | null; esDePractica: boolean },
  tipo: 'pdf' | 'xml',
): string {
  const documento = serie && numero ? `factura-${limpio(serie)}-${limpio(numero)}` : 'factura';
  return `${esDePractica ? `${MARCA_DE_PRACTICA}-` : ''}${documento}.${tipo}`;
}
