import type { AvisoDeCierreDeModulo } from '../../../../core/contratos/contabilidad.contratos.js';
import { mesesEnPalabras } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { type ClaveDePeriodo } from '../../../dominio/periodo.js';
import { montoEnTexto, saldoLegible } from '../../../dominio/cierre/saldo-legible.js';

const plural = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

/** Hechos sin partida: lo que sigue con error después del reproceso y los eventos que nadie ha procesado. */
export function hallazgoDeHechos(datos: { sinResolver: number; sinHecho: number }): HallazgoDeCierre[] {
  const { sinResolver, sinHecho } = datos;
  if (sinResolver + sinHecho === 0) return [];
  return [
    {
      codigo: 'hechos_sin_partida',
      nivel: 'pide_motivo',
      mensaje:
        `Hasta el fin de este mes, ${plural(sinResolver + sinHecho, 'registro', 'registros')} de otras pantallas no ` +
        `${sinResolver + sinHecho === 1 ? 'tiene' : 'tienen'} partida (${sinResolver} con error o pendientes y ${sinHecho} ` +
        'sin pasar a la contabilidad). Revíselos en «Hechos sin partida»: mientras sigan así, no cuentan en los libros.',
    },
  ];
}

export function hallazgoDePartidasSinContabilizar(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'partidas_sin_contabilizar',
      nivel: 'aviso',
      mensaje: `Hay ${plural(cantidad, 'partida', 'partidas')} del mes en borrador o por aprobar: no cuentan en el cierre.`,
    },
  ];
}

export function hallazgoDeRegistrosTardios(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'registros_tardios_del_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'partida automática', 'partidas automáticas')} del mes corresponden a hechos de un ` +
        'ejercicio anterior (llegaron cuando su mes o su año ya estaba cerrado): el contador decide si las reclasifica.',
    },
  ];
}

export function hallazgoDeNotasAntiguas(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'notas_de_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'movimiento de bodega corrige', 'movimientos de bodega corrigen')} notas de un año ` +
        'anterior: lo de devoluciones y rebajas quedó en Ajustes de ejercicios anteriores, y un cambio de la marca ' +
        'de inventario va al gasto de este año; revise que corresponda. No corrige la declaración de ISR del año ' +
        'anterior; su contador decide si se rectifica.',
    },
  ];
}

export function hallazgoDeSoportesAntiguos(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'soportes_de_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'faltante o pérdida', 'faltantes o pérdidas')} de un año anterior ` +
        `${cantidad === 1 ? 'recibió' : 'recibieron'} su soporte: revise con su contador si cambia lo deducible de ese ` +
        'año y si debe rectificar la declaración',
    },
  ];
}

export function hallazgoDeSoportesRetirados(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'soportes_retirados_de_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'faltante de un año anterior quedó', 'faltantes de un año anterior quedaron')} sin ` +
        'soporte y su gasto sigue, todo o en parte, en la contabilidad de otro año. Revise con su contador si ' +
        'corrige la contabilidad de ese año o rectifica su declaración.',
    },
  ];
}

export function hallazgoDeReclasificaciones(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'reclasificaciones_de_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'movimiento de un año anterior cambió', 'movimientos de un año anterior cambiaron')} ` +
        'de concepto: revise con su contador si debe rectificar la declaración de ISR de ese año.',
    },
  ];
}

export function hallazgoDeCostosDeActivos(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'costos_de_activos_de_ejercicio_anterior',
      nivel: 'aviso',
      mensaje:
        `${plural(cantidad, 'costo de activos de un año anterior se registró o anuló', 'costos de activos de un año anterior se registraron o anularon')} ` +
        'este mes contra «Ajustes de ejercicios anteriores». Revise con su contador si debe rectificar el ISR de ese ' +
        'año. Esta partida no corrige la declaración.',
    },
  ];
}

export function hallazgoDeReversas(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'reversas_en_un_ejercicio_cerrado',
      nivel: 'pide_motivo',
      mensaje:
        `${plural(cantidad, 'reversa', 'reversas')} del mes ${cantidad === 1 ? 'mueve' : 'mueven'} «Ajustes de ejercicios ` +
        'anteriores» o «IVA por rectificar»: corrigen un ejercicio ya cerrado o una declaración presentada.',
    },
  ];
}

/** La puente de apertura debe quedar en cero; lo que queda en «apertura por regularizar» lo regulariza el contador. */
export function hallazgoDeSaldoPendiente(datos: {
  codigo:
    | 'puente_de_apertura_con_saldo'
    | 'apertura_por_regularizar_con_saldo'
    | 'retenciones_de_apertura_con_saldo'
    | 'salidas_por_clasificar_con_saldo';
  cuenta: string;
  saldoCentavos: number;
  motivo: string;
}): HallazgoDeCierre[] {
  if (datos.saldoCentavos === 0) return [];
  return [
    {
      codigo: datos.codigo,
      nivel: 'pide_motivo',
      mensaje: `La cuenta ${datos.cuenta} tiene un saldo ${saldoLegible(datos.saldoCentavos)}. ${datos.motivo}`,
    },
  ];
}

/** Lo que cada módulo dijo que no pudo calcular o dejó sin resolver (depreciación, cierre cambiario, documentos viejos). */
export function hallazgosDePendientes(respuestas: ReadonlyArray<{ nombre: string; pendientes: string[] }>) {
  return respuestas.flatMap(({ nombre, pendientes }) =>
    pendientes.map<HallazgoDeCierre>((pendiente) => ({
      codigo: 'pendiente_de_un_modulo',
      nivel: 'aviso',
      mensaje: `${nombre}: ${pendiente}`,
    })),
  );
}

/** Lo que otro módulo tiene pendiente: el conteo y, solo para quien revisa, su monto. */
export function hallazgosDeAvisos(avisos: readonly AvisoDeCierreDeModulo[]): HallazgoDeCierre[] {
  return avisos
    .filter(({ cantidad }) => cantidad > 0)
    .map(({ codigo, etiqueta, cantidad, montoCentavos, pideMotivo }) => {
      const nivel = pideMotivo ? 'pide_motivo' : 'aviso';
      const hallazgo: HallazgoDeCierre = { codigo, nivel, mensaje: `${etiqueta}: ${cantidad}` };
      if (montoCentavos === null) return hallazgo;
      return { ...hallazgo, soloAlRevisar: ` (estimado ${montoEnTexto(montoCentavos)})` };
    });
}

/**
 * Los meses que siguen abiertos fuera de plazo (C. Trib. art. 94 num. 4, P-5): solo aviso. El texto no cita la ley ni la
 * multa mientras no estén cotejadas.
 */
export function hallazgoDeMesesAtrasados(atrasados: readonly ClaveDePeriodo[]): HallazgoDeCierre[] {
  if (atrasados.length === 0) return [];
  const uno = atrasados.length === 1;
  return [
    {
      codigo: 'meses_abiertos_atrasados',
      nivel: 'aviso',
      mensaje:
        `${uno ? 'Hay 1 mes' : `Hay ${atrasados.length} meses`} sin cerrar desde hace más de dos meses: ` +
        `${mesesEnPalabras(atrasados)}. ${uno ? 'Ciérrelo' : 'Ciérrelos, del más antiguo al más reciente'}. ` +
        'La contabilidad atrasada puede traer multa: consulte con su contador.',
    },
  ];
}

/** Una factura de diciembre que llega con diciembre cerrado cae en enero: se recuerda dejarlo abierto hasta el corte. */
export function hallazgoDelCorteDeProveedores({ mes }: ClaveDePeriodo): HallazgoDeCierre[] {
  if (mes !== 12) return [];
  return [
    {
      codigo: 'corte_de_proveedores',
      nivel: 'aviso',
      mensaje:
        'Cierre de fin de año: deje abierto el período hasta el corte de proveedores (enero o febrero), porque una ' +
        'factura de diciembre que llega con diciembre cerrado se registra en enero.',
    },
  ];
}

/** Una cuenta que ya no está enlazada y se quedó con saldo (CT-ORI-m, H6): solo aviso. */
export function hallazgoDeCuentaSinEnlace(cuenta: string, saldoCentavos: number): HallazgoDeCierre {
  const lado = saldoCentavos < 0 ? 'acreedor' : 'deudor';
  return {
    codigo: 'cuenta_sin_enlace_con_saldo',
    nivel: 'aviso',
    mensaje:
      `La cuenta ${cuenta} ya no está enlazada y quedó con un saldo ${lado} de ` +
      `${montoEnTexto(Math.abs(saldoCentavos))}. Si corresponde, trasládelo con una partida.`,
  };
}
