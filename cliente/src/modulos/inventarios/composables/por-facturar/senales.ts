import type { EntradaPorFacturar, SituacionDeLaEntrada } from '../../servicios/por-facturar.api';

export type TonoDeSenal = 'rojo' | 'trigo' | 'tierra';

export interface Senal {
  texto: string;
  tono: TonoDeSenal;
}

export const ETIQUETAS_DE_SITUACION: Record<SituacionDeLaEntrada, string> = {
  falta_el_precio: 'Falta el precio',
  por_facturar: 'Sin factura',
  facturada: 'Con factura',
  dada_de_baja: 'No se paga',
  devuelta: 'Devuelta',
  anulada: 'Anulada',
};

/** Sigue esperando algo: su precio o su factura. */
export const estaPendiente = ({ situacion }: Pick<EntradaPorFacturar, 'situacion'>): boolean =>
  situacion === 'por_facturar' || situacion === 'falta_el_precio';

const diaEnUtc = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`);

export const diasSinFactura = (fecha: string, hoy: string): number =>
  Math.max(0, Math.round((diaEnUtc(hoy) - diaEnUtc(fecha)) / 86_400_000));

const textoDeDias = (dias: number): string => {
  if (dias === 0) return 'Llegó hoy';
  return dias === 1 ? '1 día sin factura' : `${dias} días sin factura`;
};

type Regla = (entrada: EntradaPorFacturar, hoy: string) => Senal | null;

const si = (cumple: boolean, texto: string, tono: TonoDeSenal): Senal | null => (cumple ? { texto, tono } : null);

const REGLAS: Regla[] = [
  (e) => si(e.situacion === 'falta_el_precio', 'Falta el precio', 'rojo'),
  (e, hoy) => si(estaPendiente(e), textoDeDias(diasSinFactura(e.fecha, hoy)), 'trigo'),
  (e) => si(e.estado === 'vigente' && !e.tieneFoto, 'Sin foto', 'tierra'),
  (e) => si(e.estado === 'vigente' && !e.numeroDeVale, 'Sin vale', 'tierra'),
  (e) => si(e.fotoRepetida, 'Foto repetida', 'rojo'),
  (e) => si(e.fecha < e.anotadaEl, 'Se anotó después', 'trigo'),
  (e) => si(e.mismaPersona, 'Anotó y cerró la misma persona', 'trigo'),
];

/** Lo que conviene mirar de una entrada, en orden de urgencia. */
export const senalesDe = (entrada: EntradaPorFacturar, hoy: string): Senal[] =>
  REGLAS.flatMap((regla) => regla(entrada, hoy) ?? []);

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface FiltroDeEntradas {
  texto: string;
  soloPendientes: boolean;
}

function coincide(entrada: EntradaPorFacturar, buscado: string): boolean {
  const articulos = [...entrada.renglones, ...entrada.sinPrecio].map((r) => r.articuloNombre);
  const texto = [entrada.proveedorNombre, entrada.numeroDeVale ?? '', String(entrada.numero), ...articulos].join(' ');
  return normalizar(texto).includes(buscado);
}

/** Las pendientes con la más antigua primero (es la que más urge); con las cerradas, la más reciente primero. */
export function filtrarEntradas(entradas: EntradaPorFacturar[], filtro: FiltroDeEntradas): EntradaPorFacturar[] {
  const buscado = normalizar(filtro.texto.trim());
  const elegidas = entradas.filter(
    (e) => (!filtro.soloPendientes || estaPendiente(e)) && (!buscado || coincide(e, buscado)),
  );
  const sentido = filtro.soloPendientes ? 1 : -1;
  return elegidas.sort((a, b) => sentido * (a.fecha.localeCompare(b.fecha) || a.numero - b.numero));
}
