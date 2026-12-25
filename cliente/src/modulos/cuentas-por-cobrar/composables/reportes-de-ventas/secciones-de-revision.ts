import type { RevisionDeDirectos } from '../../servicios/tipos-de-revision-de-directos';
import { dinero, entero, fecha, filasDe, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { seccionDe } from './vista-de-reporte';

const DEVUELTO_CON: Record<string, string> = {
  efectivo: 'Efectivo',
  mismo_cheque: 'Su mismo cheque',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  cheque_de_la_empresa: 'Cheque de la empresa',
  otro: 'Otro',
  no_se_cobro: 'No se cobró',
};

const PAPELES = { vendio: 'Vendió', autorizo: 'Autorizó', autoaprobo: 'Autoaprobó' };

const TIPOS = {
  recibo: 'Recibo',
  recibo_anulado: 'Recibo anulado o rechazado',
  venta: 'Venta de contado',
  devolucion: 'Devolución',
  deposito: 'Depósito',
  deposito_anulado: 'Depósito anulado',
  salida: 'Salida de dinero',
  salida_anulada: 'Salida anulada',
  faltante: 'Faltante de un conteo',
  faltante_anulado: 'Faltante anulado',
  sobrante: 'Sobrante de un conteo',
  sobrante_anulado: 'Sobrante anulado',
  saldo_inicial: 'Saldo inicial',
  saldo_inicial_anulado: 'Saldo inicial anulado',
  dinero_del_dueno: 'Dinero del dueño',
  dinero_del_dueno_anulado: 'Dinero del dueño anulado',
};

const anuladas = ({ ventasAnuladas }: RevisionDeDirectos) =>
  seccionDe(
    'Ventas de contado anuladas',
    [
      texto('numero', 'Venta'),
      fecha('fechaDeAnulacion', 'Anulada'),
      fecha('fechaDeVenta', 'Vendida'),
      dinero('monto', 'Monto'),
      texto('cliente', 'Cliente'),
      texto('medio', 'Medio'),
      texto('devueltoCon', 'Se regresó con'),
      texto('vendio', 'Vendió'),
      texto('anulo', 'Anuló'),
      texto('autorizo', 'Autorizó'),
    ],
    filasDe(ventasAnuladas, ({ autoaprobada, ...v }) => ({
      ...v,
      devueltoCon: DEVUELTO_CON[v.devueltoCon] ?? v.devueltoCon,
      autorizo: autoaprobada ? `${v.autorizo ?? v.anulo ?? ''} (autoaprobada)`.trim() : v.autorizo,
    })),
  );

const noCobrado = ({ noSeCobro }: RevisionDeDirectos) =>
  seccionDe(
    '«No se cobró» por persona',
    [texto('persona', 'Persona'), texto('papel', 'Como'), entero('cantidad', 'Ventas'), dinero('total', 'Total')],
    filasDe(noSeCobro, (n) => ({ ...n, papel: PAPELES[n.papel] })),
  );

const faltantes = ({ faltantesPorPersona }: RevisionDeDirectos, hasta: string) =>
  seccionDe(
    `Faltantes al depositar por persona, acumulados al ${hasta}`,
    [texto('persona', 'Persona'), entero('cantidad', 'Depósitos'), dinero('total', 'Faltante')],
    filasDe(faltantesPorPersona, (f) => ({ ...f })),
  );

const salida = ({ salidaAlDepositar: s }: RevisionDeDirectos) =>
  seccionDe(
    'Lo que salió al depositar',
    [
      dinero('salio', 'Salió'),
      dinero('depositado', 'Depositado'),
      dinero('faltante', 'Faltante'),
      dinero('sobrante', 'Sobrante'),
    ],
    /[1-9]/.test(s.salio + s.depositado) ? filasDe([s], (fila) => ({ ...fila })) : [],
  );

const tardios = ({ registradoDespuesDelCorte }: RevisionDeDirectos) =>
  seccionDe(
    'Registrado después del corte con fecha anterior',
    [
      fecha('fecha', 'Fecha'),
      fecha('registradoEl', 'Anotado el'),
      texto('tipo', 'Qué'),
      texto('documento', 'Documento'),
      texto('persona', 'Anotó'),
      dinero('monto', 'Monto'),
    ],
    filasDe(registradoDespuesDelCorte, (r) => ({ ...r, tipo: TIPOS[r.tipo] })),
  );

/** Lo que se revisa aparte; las secciones vacías no salen. */
export function seccionesDeRevision(revision: RevisionDeDirectos, hastaEnTexto: string) {
  return [
    salida(revision),
    faltantes(revision, hastaEnTexto),
    anuladas(revision),
    noCobrado(revision),
    tardios(revision),
  ].filter(({ tabla }) => tabla.secciones.some(({ filas }) => filas.length > 0));
}
