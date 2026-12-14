import type { PuestoDto } from '../../dto/puesto.dto.js';
import type { CondicionDto, SolicitudDeCondicion } from '../../dto/trabajador.dto.js';

/** Además del salario y los conceptos del puesto (siempre), qué más se lleva. */
export interface QueLlevar {
  jornada: boolean;
  actividad: boolean;
}

interface Entrada {
  puesto: PuestoDto;
  actual: CondicionDto;
  aplicacion: { vigenteDesde: string; llevar: QueLlevar };
}

/** El salario, el tipo de pago y la clase del puesto; la jornada y la actividad solo si se piden. Sin salario (confidencial), queda el de la persona. */
function ajustesDeAplicacion({ puesto, actual, aplicacion }: Entrada): SolicitudDeCondicion['ajustes'] {
  const conSalario = puesto.salarioBase !== null;
  const { llevar } = aplicacion;
  return {
    tipoDePago: puesto.tipoDePago,
    claseDeTrabajo: puesto.claseDeTrabajo,
    salarioBase: conSalario ? puesto.salarioBase : actual.salarioBase,
    unidadDelSalario: conSalario ? puesto.unidadDelSalario : actual.unidadDelSalario,
    destinoDelCosto: actual.destinoDelCosto,
    jornada: llevar.jornada ? puesto.jornada : actual.jornada,
    horasSemanales: llevar.jornada ? puesto.horasSemanales : actual.horasSemanales,
    actividad: llevar.actividad ? puesto.actividad : actual.actividad,
  };
}

/** Los conceptos del puesto y, aparte, los propios de la persona (`del_puesto = false`) que el puesto no trae. */
function conceptosDeAplicacion({ puesto, actual }: Entrada): SolicitudDeCondicion['conceptos'] {
  const delPuestoIds = new Set(puesto.conceptos.map(({ conceptoId }) => conceptoId));
  const propios = actual.conceptos.filter(({ delPuesto, conceptoId }) => !delPuesto && !delPuestoIds.has(conceptoId));
  const delPuesto = puesto.conceptos.map(({ conceptoId, valor, cantidad }) => ({
    conceptoId,
    valor,
    cantidad,
    consentimientoEn: null,
  }));
  return [
    ...delPuesto,
    ...propios.map(({ conceptoId, valor, cantidad, consentimientoEn }) => ({
      conceptoId,
      valor,
      cantidad,
      consentimientoEn,
    })),
  ];
}

/**
 * Lo que la condición queda siendo al aplicarle el puesto: la persona conserva su departamento, su ubicación y los
 * conceptos propios.
 */
export function solicitudDeAplicacion(entrada: Entrada): SolicitudDeCondicion {
  const { puesto, actual, aplicacion } = entrada;
  return {
    vigenteDesde: aplicacion.vigenteDesde,
    puestoId: puesto.id,
    grupoDePagoId: actual.grupoDePagoId,
    localidadId: actual.localidadId,
    departamentoId: actual.departamentoId,
    ajustes: ajustesDeAplicacion(entrada),
    conceptos: conceptosDeAplicacion(entrada),
  };
}
