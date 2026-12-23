import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { CierreLeido } from './filas-leidas.js';
import {
  agrupar,
  dinero,
  entero,
  fecha,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

/** Sin ver faltantes por persona, ningún renglón dice quién tenía la caja (S-26). */
const responsable = (conPersona: boolean) => (conPersona ? [texto('responsable', 'Responsable')] : []);

const datosDelTurno = (c: CierreLeido, conPersona: boolean) => ({
  fecha: c.fecha,
  caja: c.caja,
  turno: c.turno,
  ...(conPersona ? { responsable: c.responsable } : {}),
});

const columnasDelTurno = (conPersona: boolean) => [
  fecha('fecha', 'Fecha'),
  texto('caja', 'Caja'),
  texto('turno', 'Turno'),
  ...responsable(conPersona),
];

const porTurno = (cierres: readonly CierreLeido[], conPersona: boolean): SeccionDeReporte => ({
  clave: 'turnos',
  titulo: 'Cierres por turno',
  columnas: [
    ...columnasDelTurno(conPersona),
    dinero('fondo', 'Fondo'),
    dinero('esperado', 'Esperado'),
    dinero('contado', 'Contado'),
    dinero('diferencia', 'Diferencia'),
    dinero('diferenciaDeCheques', 'Diferencia de cheques'),
    texto('motivo', 'Motivo'),
  ],
  filas: cierres.map((c) => ({
    ...datosDelTurno(c, conPersona),
    fondo: deCentavos(c.fondoInicialCentavos),
    esperado: deCentavos(c.esperadoCentavos),
    contado: deCentavos(c.contadoCentavos),
    diferencia: deCentavos(c.diferenciaCentavos),
    diferenciaDeCheques: deCentavos(c.diferenciaDeChequesCentavos),
    motivo: c.motivo,
  })),
});

const porMedio = (cierres: readonly CierreLeido[], conPersona: boolean): SeccionDeReporte => ({
  clave: 'medios',
  titulo: 'Por medio de pago',
  columnas: [
    ...columnasDelTurno(conPersona),
    texto('origen', 'Origen'),
    texto('medio', 'Medio'),
    dinero('monto', 'Monto'),
  ],
  filas: cierres.flatMap((c) =>
    c.partidas.map((p) => ({
      ...datosDelTurno(c, conPersona),
      origen: p.origen,
      medio: p.medio,
      monto: deCentavos(p.montoCentavos),
    })),
  ),
});

const faltantes = (cierres: readonly CierreLeido[]) => -suma(cierres, (c) => Math.min(c.diferenciaCentavos, 0));
const sobrantes = (cierres: readonly CierreLeido[]) => suma(cierres, (c) => Math.max(c.diferenciaCentavos, 0));

const faltantesDeCheques = (cierres: readonly CierreLeido[]) =>
  -suma(cierres, (c) => Math.min(c.diferenciaDeChequesCentavos, 0));
const sobrantesDeCheques = (cierres: readonly CierreLeido[]) =>
  suma(cierres, (c) => Math.max(c.diferenciaDeChequesCentavos, 0));

const totalesDeDiferencias = (cierres: readonly CierreLeido[]) => [
  totalDinero('faltantes', 'Faltantes de efectivo', faltantes(cierres)),
  totalDinero('sobrantes', 'Sobrantes de efectivo', sobrantes(cierres)),
  totalDinero('faltantesDeCheques', 'Faltantes de cheques', faltantesDeCheques(cierres)),
  totalDinero('sobrantesDeCheques', 'Sobrantes de cheques', sobrantesDeCheques(cierres)),
];

/** «Cierres de caja»: esperado, contado y diferencia de cada turno cerrado, también por medio (§15.1). */
export function armarCierres(cierres: readonly CierreLeido[], conPersona: boolean): CuerpoDeReporte {
  return {
    totales: [totalEntero('turnos', 'Turnos cerrados', cierres.length), ...totalesDeDiferencias(cierres)],
    secciones: [porTurno(cierres, conPersona), porMedio(cierres, conPersona)],
  };
}

function resumen(
  cierres: readonly CierreLeido[],
  { clave, titulo, por }: { clave: string; titulo: string; por: (c: CierreLeido) => string },
): SeccionDeReporte {
  return {
    clave,
    titulo,
    columnas: [
      texto('grupo', titulo),
      entero('veces', 'Turnos con diferencia'),
      dinero('faltantes', 'Faltantes'),
      dinero('sobrantes', 'Sobrantes'),
      dinero('faltantesDeCheques', 'Faltantes de cheques'),
      dinero('sobrantesDeCheques', 'Sobrantes de cheques'),
    ],
    filas: agrupar(cierres, por).map(([grupo, del]) => ({
      grupo,
      veces: del.length,
      faltantes: deCentavos(faltantes(del)),
      sobrantes: deCentavos(sobrantes(del)),
      faltantesDeCheques: deCentavos(faltantesDeCheques(del)),
      sobrantesDeCheques: deCentavos(sobrantesDeCheques(del)),
    })),
  };
}

/** «Faltantes y sobrantes»: por caja y, con permiso, por persona (§15.1, S-26). */
export function armarFaltantesYSobrantes(cierres: readonly CierreLeido[], conPersona: boolean): CuerpoDeReporte {
  const conDiferencia = cierres.filter((c) => c.diferenciaCentavos !== 0 || c.diferenciaDeChequesCentavos !== 0);
  const porPersona = { clave: 'personas', titulo: 'Persona', por: (c: CierreLeido) => c.responsable ?? '' };
  return {
    totales: totalesDeDiferencias(conDiferencia),
    secciones: [
      resumen(conDiferencia, { clave: 'cajas', titulo: 'Caja', por: (c) => c.caja }),
      ...(conPersona ? [resumen(conDiferencia, porPersona)] : []),
      porTurno(conDiferencia, conPersona),
    ],
  };
}
