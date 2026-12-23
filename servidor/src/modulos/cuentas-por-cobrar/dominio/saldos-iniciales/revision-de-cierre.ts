import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../core/contratos/empresas.contratos.js';
import { sumarDias, sumarMeses } from '../vencimiento.js';

/** Lo que suman los saldos iniciales de un cliente (centavos, sin aplicar nada). */
export interface SumasDelCliente {
  documentos: number;
  cargosCentavos: number;
  /** Notas a favor y saldos a favor. */
  aFavorCentavos: number;
}

export interface DatosDeLaRevision {
  fechaDeInicio: string;
  /** `null` con la cartera apagada: no se dice nada de saldos iniciales. */
  saldos: {
    clientes: SumasDelCliente[];
    /** Los cargos de saldo inicial que vencieron hace más de 12 meses al corte. */
    vencidos: { cantidad: number; montoCentavos: number };
  } | null;
  /** `null` con la caja apagada. */
  turnosAbiertos: number | null;
}

const suma = (valores: number[]) => valores.reduce((total, valor) => total + valor, 0);
const plural = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;
const quetzales = (centavos: number) => `Q${deCentavos(centavos)}`;
const legible = (fecha: string) => fecha.split('-').reverse().join('/');
const netoDe = ({ cargosCentavos, aFavorCentavos }: SumasDelCliente) => cargosCentavos - aFavorCentavos;

/** Los cargos con vencimiento anterior a esta fecha llevan más de 12 meses vencidos al corte. */
export const limiteDeVencidos = (fechaDeInicio: string): string => sumarMeses(sumarDias(fechaDeInicio, -1), -12);

const aviso = (codigo: string, mensaje: string): HallazgoDeCierre => ({
  codigo,
  nivel: 'aviso',
  mensaje,
  registro: null,
});

function hallazgosDeSaldos({ fechaDeInicio, saldos }: DatosDeLaRevision): HallazgoDeCierre[] {
  if (!saldos) return [];
  const { clientes, vencidos } = saldos;
  const hallazgos: HallazgoDeCierre[] = [];
  if (clientes.length === 0) {
    const corte = legible(sumarDias(fechaDeInicio, -1));
    const mensaje = `No hay ningún saldo inicial de clientes. Si le debían algo al ${corte}, cárguelo antes de cerrar.`;
    hallazgos.push(aviso('sin_saldos_iniciales', mensaje));
  }
  const aFavor = clientes.map(netoDe).filter((neto) => neto < 0);
  if (aFavor.length > 0) {
    const mensaje = `${plural(aFavor.length, 'cliente queda', 'clientes quedan')} con saldo a favor por ${quetzales(-suma(aFavor))} (anticipos o pagos de más al corte).`;
    hallazgos.push(aviso('cliente_con_saldo_a_favor', mensaje));
  }
  if (vencidos.cantidad > 0) {
    const mensaje = `${plural(vencidos.cantidad, 'documento de saldo inicial venció', 'documentos de saldo inicial vencieron')} hace más de 12 meses por ${quetzales(vencidos.montoCentavos)}: revise si se cobran o se castigan.`;
    hallazgos.push(aviso('vencidos_hace_mucho', mensaje));
  }
  return hallazgos;
}

function hallazgosDeTurnos({ turnosAbiertos }: DatosDeLaRevision): HallazgoDeCierre[] {
  if (!turnosAbiertos) return [];
  const mensaje = `${plural(turnosAbiertos, 'turno de caja sigue abierto', 'turnos de caja siguen abiertos')}: ciérrelo antes de cerrar la carga.`;
  return [aviso('turnos_abiertos', mensaje)];
}

const cifra = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});
const conteo = (clave: string, etiqueta: string, valor: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'cantidad',
  valor: String(valor),
  registro: null,
});

/** Saldo de clientes y saldo a favor van separados: uno es activo y el otro pasivo, no se compensan. */
function cifrasDelCuadre({ saldos }: DatosDeLaRevision): CifraDelCuadre[] {
  if (!saldos) return [];
  const { clientes } = saldos;
  const netos = clientes.map(netoDe);
  return [
    conteo('documentos', 'Documentos', suma(clientes.map(({ documentos }) => documentos))),
    conteo('clientes', 'Clientes', clientes.length),
    cifra('cargos', 'Cargos', suma(clientes.map(({ cargosCentavos }) => cargosCentavos))),
    cifra('saldos_a_favor', 'Saldos a favor', suma(clientes.map(({ aFavorCentavos }) => aFavorCentavos))),
    cifra('saldo_de_clientes', 'Saldo de clientes', suma(netos.filter((neto) => neto > 0))),
    cifra('saldo_a_favor_de_clientes', 'Saldo a favor de clientes', -suma(netos.filter((neto) => neto < 0))),
  ];
}

function resumenDe({ saldos }: DatosDeLaRevision): string | null {
  if (!saldos || saldos.clientes.length === 0) return null;
  const documentos = suma(saldos.clientes.map((cliente) => cliente.documentos));
  return `${plural(documentos, 'documento', 'documentos')} de ${plural(saldos.clientes.length, 'cliente', 'clientes')}`;
}

/** Lo que Ventas y cobros dice antes de cerrar la carga inicial (EM-2): turnos abiertos y saldos iniciales, solo avisos. */
export function revisionDeCierreDeVentasYCobros(datos: DatosDeLaRevision): RevisionDeCierreDeModulo {
  return {
    nombreDelModulo: 'Ventas y cobros',
    resumen: resumenDe(datos),
    ruta: datos.saldos ? '/cuentas-por-cobrar/saldos-iniciales' : null,
    hallazgos: [...hallazgosDeTurnos(datos), ...hallazgosDeSaldos(datos)],
    cifras: cifrasDelCuadre(datos),
  };
}
