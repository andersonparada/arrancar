import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El ciclo no tiene cosecha ni pérdida registrada: no hay qué liquidar. */
export class CicloSinCosecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_sin_cosecha';

  constructor() {
    super('El ciclo no tiene cosechas ni pérdidas: registre una cosecha o una pérdida antes de cerrarlo.');
  }
}

/** Una formación no se cierra con `cerrar` salvo con pérdida total: termina al iniciar la producción de su plantación. */
export class CierreDeFormacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'cierre_de_formacion';

  constructor() {
    super(
      'El ciclo de formación se cierra al iniciar la producción de su plantación, o con la pérdida total de lo sembrado.',
    );
  }
}

/**
 * El ciclo tiene costos o cosechas con fecha del hecho posterior a la del cierre (labores, aplicaciones, depreciación,
 * asignaciones, repartos, renta en especie): el cierre solo liquida lo incurrido hasta su fecha (NIIF Pymes 2.36, 13.5, 13.8).
 */
export class MovimientoPosteriorAlCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'costos_posteriores_al_cierre';

  constructor(detalles: { fecha: string; movimientos: Array<{ tipo: string; id: string; fecha: string }> }) {
    super(
      'Hay movimientos después de la fecha elegida (labores, curado, depreciación, renta…): pase estos movimientos a otro ciclo o elija una fecha posterior.',
      detalles,
    );
  }
}

/** Quien cierra no ve los costos y quiso escribir un valor o un precio: se aplican solas las reglas acordadas. */
export class MontoDelCierreSinPermiso extends DatoInvalido {
  readonly codigo = 'monto_sin_permiso';

  constructor() {
    super('Escribir el valor de la renta o el precio en finca pide poder ver los costos: déjelos en blanco.');
  }
}

/** Falta un precio de referencia y quien cierra no puede verlos ni anotarlos. */
export class PrecioDeReferenciaSinPermiso extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_de_referencia_sin_permiso';

  constructor(nombre: string) {
    super(`Falta el precio de referencia de ${nombre}; lo debe anotar quien tenga permiso de ver costos.`, { nombre });
  }
}

/** La fecha del cierre cae en un período contable o un mes de Inventarios ya cerrado. */
export class FechaDeCierreCerrada extends DatoInvalido {
  readonly codigo = 'fecha_de_cierre_cerrada';

  constructor(primerDiaAbierto: string) {
    super(`La fecha del cierre cae en un período cerrado: use el ${primerDiaAbierto} o una fecha posterior.`, {
      primerDiaAbierto,
    });
  }
}

/** La fecha del cierre es anterior a la última cosecha o pérdida del ciclo. */
export class FechaDeCierreAnterior extends DatoInvalido {
  readonly codigo = 'fecha_de_cierre_anterior';

  constructor(ultima: string) {
    super(`El cierre no puede ser anterior a la última cosecha o pérdida del ciclo (${ultima}).`, { ultima });
  }
}

/** El ciclo no está cerrado: no hay qué reabrir. */
export class CicloNoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_cerrado';

  constructor() {
    super('El ciclo no está cerrado.');
  }
}

/** Reabrir exige que el mes del cierre siga abierto en Contabilidad e Inventarios. */
export class ReaperturaConFechaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'reapertura_con_fecha_cerrada';

  constructor(fecha: string) {
    super(`No se puede reabrir: el período del cierre (${fecha}) ya está cerrado.`, { fecha });
  }
}

/** Lo que de un contrato puede viajar en un error: cantidades, nunca montos ni valores (lista de lo permitido). */
export interface DatosDeRentaEnError {
  contratoId: string;
  porcentaje: string;
  tope: string;
  devengado: string;
}

/** Copia solo los campos permitidos: un objeto de dominio con montos no se esparce dentro de un error. */
export function datosPermitidosDeRenta(origen: DatosDeRentaEnError): DatosDeRentaEnError {
  const { contratoId, porcentaje, tope, devengado } = origen;
  return { contratoId, porcentaje, tope, devengado };
}

/** La renta en porcentaje devengada pasa del % del contrato sobre la cosecha real. */
export class RentaPasaDeLaCosechaAlCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_excede_la_cosecha_al_cerrar';

  constructor(datos: DatosDeRentaEnError) {
    const detalles = datosPermitidosDeRenta(datos);
    super(
      `La renta en especie devengada (${detalles.devengado}) pasa del ${detalles.porcentaje} % de la cosecha real (${detalles.tope}): corríjala antes de cerrar.`,
      detalles,
    );
  }
}

/** Anular la cosecha dejaría la renta en porcentaje por encima de lo que se cosechó. */
export class CosechaConRentaDevengada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_con_renta_devengada';

  constructor(
    datos: DatosDeRentaEnError & { devengos: Array<{ asignacionId: string; mes: string; cantidad: string }> },
  ) {
    const devengos = datos.devengos.map(({ asignacionId, mes, cantidad }) => ({ asignacionId, mes, cantidad }));
    const detalles = { ...datosPermitidosDeRenta(datos), devengos };
    const lista = devengos.map((devengo) => `${devengo.mes.slice(0, 7)}: ${devengo.cantidad}`).join('; ');
    super(
      `Ya se devengó renta sobre esta cosecha: registre primero la cosecha corregida o anule o baje estos devengos (${lista}). Lo devengado (${detalles.devengado}) pasaría del ${detalles.porcentaje} % de lo que quedaría cosechado (${detalles.tope}).`,
      detalles,
    );
  }
}

/** La plantación no está en el estado que pide la acción. */
export class PlantacionFueraDeEstado extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_no_productiva';
}

/** La formación no tiene costo que capitalizar. */
export class FormacionSinCosto extends ReglaDeNegocioInfringida {
  readonly codigo = 'formacion_sin_costo';

  constructor() {
    super('La formación no tiene costo acumulado: no hay nada que pasar a Activos fijos.');
  }
}

/** La plantación todavía tiene campañas sin anular. */
export class PlantacionConCampanas extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_con_campanas';

  constructor(accion: string) {
    super(
      `No se puede ${accion}: la plantación tiene campañas abiertas o con movimientos. Ciérrelas o anúlelas primero.`,
    );
  }
}

/** Pasar a producción o retirar una plantación necesita Activos fijos. */
export class PlantacionRequiereActivosFijos extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_activos_fijos';

  constructor() {
    super('La plantación productiva se deprecia en Activos fijos: ese módulo no está activo en esta cuenta.');
  }
}

/** Hay varios artículos y a alguno le falta el precio con que repartir el costo: se pide el precio en finca. */
export class PrecioParaRepartirFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_de_referencia_faltante_al_cerrar';

  constructor(detalles: { articuloId: string; nombre: string; unidad?: string }) {
    const porUnidad = detalles.unidad ? ` (quetzales por ${detalles.unidad})` : '';
    super(`Anote el precio de referencia de ${detalles.nombre}${porUnidad} para repartir el costo.`, detalles);
  }
}

/** El precio en finca anotado en el cierre no es un número válido. */
export class PrecioEnFincaInvalido extends DatoInvalido {
  readonly codigo = 'precio_en_finca_invalido';

  constructor(articuloId: string) {
    super('El precio en finca debe ser un número mayor que cero, con hasta 6 decimales.', { articuloId });
  }
}

/** Hay movimientos de la formación con fecha posterior al inicio de la producción: ya no son costo de formación. */
export class FormacionConMovimientosPosteriores extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimientos_de_formacion_posteriores';

  constructor(detalles: { fecha: string; movimientos: Array<{ tipo: string; id: string; fecha: string }> }) {
    const lista = detalles.movimientos.map((movimiento) => `${movimiento.tipo} del ${movimiento.fecha}`).join(', ');
    super(
      `La formación tiene movimientos posteriores al ${detalles.fecha} (${lista}). Pase estos movimientos a la campaña o elija una fecha posterior.`,
      detalles,
    );
  }
}

export type LoQueSeCierra = 'siembra' | 'plantación';

/** Hay labores anotadas en «El día de la cuadrilla» cuyo pago todavía no es costo del ciclo: la cosecha entraría barata. */
export class FaltaLaManoDeObra extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_la_mano_de_obra';

  constructor(labores: number, de: LoQueSeCierra) {
    const cuantas = `${labores} ${labores === 1 ? 'labor' : 'labores'}`;
    super(`A esta ${de} le falta la mano de obra de ${cuantas}.`, { labores });
  }
}
