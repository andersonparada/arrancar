import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { exigirConceptosAsignables } from '../dominio/conceptos-de-condicion.js';
import type { ConceptoDeCondicion, DatosDeCondicion } from '../dominio/datos-de-condicion.js';
import { PuestoInactivo, TrabajadorInvalido } from '../dominio/errores-de-trabajador.js';
import { normalizarConceptosDeCondicion } from '../dominio/reglas-de-condicion.js';
import { conDecimales } from '../dominio/reglas-de-puesto.js';
import type { PuestoDto } from './dto/puesto.dto.js';
import type { SolicitudDeCondicion } from './dto/trabajador.dto.js';
import { exigirPagoDelPuesto } from './exigir-pago-del-puesto.js';
import { exigirCondicionSinMontos } from './proyector-de-trabajadores.js';
import type { ConsultasDeConceptosDelPuesto } from './puertos/consultas-de-conceptos-del-puesto.js';
import type { ConsultasPuestos } from './puertos/consultas-puestos.js';
import type { ConsultasDeUbicacion } from './puertos/puertos-de-la-ficha.js';

/** Lo que cambia según quién pide y sobre qué persona. */
export interface ContextoDeCondicion {
  /** `planilla.montos.ver`: puede escribir salarios y valores; sin él, los montos se copian del puesto. */
  verMontos: boolean;
  /** El tercero tiene NIT (el ISR lo exige). */
  tieneNit: boolean;
  /** Los conceptos que la condición ya tenía (uno inactivo se conserva). */
  previos?: ReadonlySet<string>;
  /** Al corregir, el puesto inactivo se admite si la condición ya lo tenía. */
  puestoPrevio?: string;
}

/** El ajuste de la persona si se escribió (también `null`); si no, lo que dice el puesto. */
const elegido = <T>(ajuste: T | undefined, delPuesto: T): T => (ajuste === undefined ? delPuesto : ajuste);

function baseDelPuesto(puesto: PuestoDto, solicitud: SolicitudDeCondicion): Omit<DatosDeCondicion, 'conceptos'> {
  const ajustes = solicitud.ajustes ?? {};
  return {
    vigenteDesde: solicitud.vigenteDesde,
    grupoDePagoId: solicitud.grupoDePagoId,
    localidadId: solicitud.localidadId,
    departamentoId: elegido(solicitud.departamentoId, puesto.departamentoId),
    puestoId: puesto.id,
    nombreDelPuesto: puesto.nombre,
    ajustada: false,
    actividad: elegido(ajustes.actividad, puesto.actividad),
    jornada: elegido(ajustes.jornada, puesto.jornada),
    horasSemanales: elegido(ajustes.horasSemanales, puesto.horasSemanales),
    tipoDePago: elegido(ajustes.tipoDePago, puesto.tipoDePago),
    claseDeTrabajo: elegido(ajustes.claseDeTrabajo, puesto.claseDeTrabajo),
    salarioBase: elegido(ajustes.salarioBase, puesto.salarioBase),
    unidadDelSalario: elegido(ajustes.unidadDelSalario, puesto.unidadDelSalario),
    destinoDelCosto: elegido(ajustes.destinoDelCosto, puesto.destinoDelCosto),
  };
}

function conceptosDe(puesto: PuestoDto, solicitud: SolicitudDeCondicion, verMontos: boolean): ConceptoDeCondicion[] {
  const delPuesto = new Map(puesto.conceptos.map((concepto) => [concepto.conceptoId, concepto]));
  if (solicitud.conceptos === undefined) {
    return puesto.conceptos.map(({ conceptoId, valor, cantidad }) => ({
      conceptoId,
      valor,
      cantidad,
      consentimientoEn: null,
      delPuesto: true,
    }));
  }
  return solicitud.conceptos.map(({ conceptoId, valor, cantidad, consentimientoEn }) => {
    const origen = delPuesto.get(conceptoId);
    const copiar = !verMontos && origen !== undefined;
    return {
      conceptoId,
      valor: copiar ? origen.valor : valor,
      cantidad: copiar ? origen.cantidad : cantidad,
      consentimientoEn,
      delPuesto: origen !== undefined,
    };
  });
}

const llaveDeConcepto = ({
  conceptoId,
  valor,
  cantidad,
}: Pick<ConceptoDeCondicion, 'conceptoId' | 'valor' | 'cantidad'>) => `${conceptoId}|${valor}|${cantidad}`;

const CAMPOS_COMPARADOS = [
  'actividad',
  'jornada',
  'horasSemanales',
  'tipoDePago',
  'claseDeTrabajo',
  'destinoDelCosto',
  'departamentoId',
] as const;

/** ¿El salario y la unidad son los del puesto? Un puesto sin salario no marca ajuste por ponerlo. */
function mismoSalario(puesto: PuestoDto, datos: DatosDeCondicion): boolean {
  const salarioDelPuesto = puesto.salarioBase === null ? datos.salarioBase : conDecimales(puesto.salarioBase, 2);
  return (
    datos.salarioBase === salarioDelPuesto &&
    (puesto.unidadDelSalario === null || datos.unidadDelSalario === puesto.unidadDelSalario)
  );
}

/** Los conceptos del puesto, ordenados por llave, como los dejaría una condición sin ajustes. */
function llavesDeLosConceptosDelPuesto(puesto: PuestoDto): string[] {
  const delPuesto = puesto.conceptos.map(({ conceptoId, valor, cantidad }) => ({
    conceptoId,
    valor,
    cantidad,
    consentimientoEn: null,
    delPuesto: true,
  }));
  return normalizarConceptosDeCondicion(delPuesto).map(llaveDeConcepto).sort();
}

/** ¿Algún valor o concepto difiere de lo que propone el puesto? */
function difiereDelPuesto(puesto: PuestoDto, datos: DatosDeCondicion): boolean {
  const iguales = CAMPOS_COMPARADOS.every((campo) => datos[campo] === puesto[campo]) && mismoSalario(puesto, datos);
  const propios = datos.conceptos.map(llaveDeConcepto).sort();
  return !iguales || JSON.stringify(llavesDeLosConceptosDelPuesto(puesto)) !== JSON.stringify(propios);
}

/** Arma los datos de una condición a partir del puesto y de lo que el usuario ajustó (`docs/modulos/diseno-planilla.md` §21.2). */
export class PreparadorDeCondicion {
  constructor(
    private readonly dependencias: {
      puestos: ConsultasPuestos;
      conceptos: ConsultasDeConceptosDelPuesto;
      ubicacion: ConsultasDeUbicacion;
    },
  ) {}

  /**
   * @throws MontosSinPermiso si llegan montos de quien no tiene `montos.ver`.
   * @throws PuestoInactivo, RecursoNoEncontrado, TrabajadorInvalido o ConceptoDeSistema si algo no se admite.
   */
  async preparar(solicitud: SolicitudDeCondicion, contexto: ContextoDeCondicion): Promise<DatosDeCondicion> {
    exigirCondicionSinMontos(solicitud, contexto);
    const puesto = await this.dependencias.puestos.obtener(solicitud.puestoId);
    if (!contexto.verMontos) exigirPagoDelPuesto(puesto, solicitud);
    if (!puesto.activo && contexto.puestoPrevio !== puesto.id) throw new PuestoInactivo();
    await this.revisarUbicacion(solicitud);
    const base = baseDelPuesto(puesto, solicitud);
    if (base.departamentoId !== null && base.departamentoId !== puesto.departamentoId) {
      if (!(await this.dependencias.puestos.departamentoEstaActivo(base.departamentoId))) {
        throw new TrabajadorInvalido('El departamento está inactivo: reactívelo o elija otro.');
      }
    }
    const conceptos = normalizarConceptosDeCondicion(conceptosDe(puesto, solicitud, contexto.verMontos));
    await this.revisarConceptos(conceptos, { ...contexto, actividad: base.actividad });
    const datos = { ...base, conceptos };
    return { ...datos, ajustada: difiereDelPuesto(puesto, normalizarSalario(datos)) };
  }

  private async revisarUbicacion({ localidadId, grupoDePagoId }: SolicitudDeCondicion): Promise<void> {
    const { ubicacion } = this.dependencias;
    const localidad = await ubicacion.localidad(localidadId);
    if (!localidad) throw new RecursoNoEncontrado('La localidad');
    if (!localidad.activa) throw new TrabajadorInvalido('La localidad está inactiva.');
    const grupo = await ubicacion.grupo(grupoDePagoId);
    if (!grupo) throw new RecursoNoEncontrado('El grupo de pago');
    if (!grupo.activa) throw new TrabajadorInvalido('El grupo de pago está inactivo.');
    if (grupo.localidadId !== null && grupo.localidadId !== localidadId) {
      throw new TrabajadorInvalido('El grupo de pago es de otra localidad.');
    }
  }

  private async revisarConceptos(
    conceptos: readonly ConceptoDeCondicion[],
    contexto: ContextoDeCondicion & { actividad: string },
  ) {
    const encontrados = await this.dependencias.conceptos.porIds(conceptos.map(({ conceptoId }) => conceptoId));
    exigirConceptosAsignables(conceptos, new Map(encontrados.map((concepto) => [concepto.id, concepto])), {
      tieneNit: contexto.tieneNit,
      actividad: contexto.actividad,
      previos: contexto.previos ?? new Set(),
    });
  }
}

/** El salario con dos decimales, para compararlo con el del puesto. */
const normalizarSalario = (datos: DatosDeCondicion): DatosDeCondicion => ({
  ...datos,
  salarioBase: datos.salarioBase === null ? null : conDecimales(datos.salarioBase, 2),
});
