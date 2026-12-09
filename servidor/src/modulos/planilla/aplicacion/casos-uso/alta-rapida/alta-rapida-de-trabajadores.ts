import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import { TOPE_DE_ALTA_RAPIDA } from '../../../dominio/datos-de-trabajador.js';
import { TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { Trabajador } from '../../../dominio/trabajador.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { PuestoDto } from '../../dto/puesto.dto.js';
import type { SolicitudDeAltaRapida, TrabajadorDeAltaRapida, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import type {
  ConsultaDeInscripcion,
  PersonaRegistrada,
  RegistroDePersonas,
  TerceroParaTrabajador,
} from '../../puertos/puertos-de-la-ficha.js';
import { MOTIVO_SIN_DOCUMENTO, MOTIVO_SIN_INSCRIPCION } from './motivos-de-alta-rapida.js';
import { agregarCondicion } from '../condiciones/agregar-condicion.js';
import { contextoDelTercero, revisarFichaNueva } from '../trabajadores/ayudas-de-la-ficha.js';
import { codigoDeTrabajador } from '../trabajadores/crear-trabajador.js';
import {
  fichaParaAuditar,
  RECURSO_DE_TRABAJADORES,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';

type DependenciasDeAltaRapida = DependenciasDeTrabajadores & {
  puestos: { obtener(puestoId: string): Promise<PuestoDto> };
  registro: RegistroDePersonas;
  inscripcion: ConsultaDeInscripcion;
  operaciones: RegistroDeOperaciones;
};

type PersonaDeLote = SolicitudDeAltaRapida['personas'][number];

/** Lo que vale para todo el lote y se prepara una sola vez. */
interface Lote {
  solicitud: SolicitudDeAltaRapida;
  puesto: PuestoDto;
  condicion: DatosDeCondicion;
  cotizaIgss: boolean;
}

interface AltaDeUna {
  persona: PersonaDeLote;
  registrada: PersonaRegistrada;
  lote: Lote;
}

export class AltaRapidaDeTrabajadores {
  constructor(private readonly dependencias: DependenciasDeAltaRapida) {}

  /**
   * Da de alta un lote de hasta 200 personas en una transacción: Terceros registra las personas (con DPI reutiliza la
   * que ya exista), y cada una recibe su ficha, su relación y la condición copiada del puesto. Sin DPI no hay cuenta
   * bancaria ni afiliación; con DPI y la empresa inscrita entra afiliada en trámite. Cada persona declara su mayoría de
   * edad (a nombre del usuario) o trae su fecha de nacimiento. Cada una queda auditada. Con la misma clave de
   * idempotencia, un reintento devuelve lo ya dado de alta.
   * @throws TrabajadorInvalido si el lote está vacío o pasa de 200.
   * @throws MayoriaDeEdadRequerida, EdadMinima o RecursoDuplicado si una persona no cumple (se deshace todo el lote).
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeAltaRapida,
    vista: VistaDelTrabajador,
  ): Promise<TrabajadorDeAltaRapida[]> {
    const { personas } = solicitud;
    if (personas.length === 0 || personas.length > TOPE_DE_ALTA_RAPIDA) {
      throw new TrabajadorInvalido(`El lote lleva de 1 a ${TOPE_DE_ALTA_RAPIDA} personas.`);
    }
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const identidad = { empresaId, usuarioId, clave: solicitud.claveDeIdempotencia, operacion: 'alta_rapida' };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.darDeAltaElLote(operador, { solicitud, vista })),
    );
  }

  private async darDeAltaElLote(
    operador: Operador,
    { solicitud, vista }: { solicitud: SolicitudDeAltaRapida; vista: VistaDelTrabajador },
  ): Promise<TrabajadorDeAltaRapida[]> {
    const { personas } = solicitud;
    const lote = await this.prepararLote(solicitud, vista);
    const duplicados = await this.posiblesDuplicados(personas);
    const registro = personas.map(({ nombres, apellidos, dpi, nit }) => ({ nombres, apellidos, dpi, nit }));
    const registradas = await this.dependencias.registro.registrar(operador, registro);
    const altas: TrabajadorDeAltaRapida[] = [];
    for (const [indice, persona] of personas.entries()) {
      const registrada = registradas[indice] as PersonaRegistrada;
      const alta = await this.darDeAlta(operador, { persona, registrada, lote });
      altas.push({ ...alta, posibleDuplicado: duplicados[indice] ?? false });
    }
    return altas;
  }

  private posiblesDuplicados(personas: PersonaDeLote[]): Promise<boolean[]> {
    return this.dependencias.consultas.posiblesDuplicados(
      personas.map((persona) => ({
        nombres: persona.nombres,
        apellidos: persona.apellidos,
        sexo: persona.sexo,
        departamento: persona.vecindadDepartamentoCodigo,
        municipio: persona.vecindadMunicipioCodigo,
      })),
    );
  }

  private async prepararLote(solicitud: SolicitudDeAltaRapida, vista: VistaDelTrabajador): Promise<Lote> {
    const { puestos, preparador, inscripcion } = this.dependencias;
    const pedida = { ...solicitud, vigenteDesde: solicitud.fechaDeInicio };
    return {
      solicitud,
      puesto: await puestos.obtener(solicitud.puestoId),
      condicion: await preparador.preparar(pedida, { ...vista, tieneNit: false }),
      cotizaIgss: await inscripcion.cotizaIgss(),
    };
  }

  private async darDeAlta(
    operador: Operador,
    alta: AltaDeUna,
  ): Promise<Omit<TrabajadorDeAltaRapida, 'posibleDuplicado'>> {
    const dependencias = this.dependencias;
    const tercero = await dependencias.terceros.obtener(alta.registrada.terceroId);
    const ficha = await this.crearFicha(operador, { ...alta, tercero });
    const relacion = await this.crearRelacion(operador, ficha, alta.lote);
    await agregarCondicion(dependencias, { operador, trabajador: ficha, relacion, datos: alta.lote.condicion });
    await dependencias.auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: ficha.id.valor,
      accion: 'crear',
      anterior: {
        altaRapida: true,
        ...(await fichaParaAuditar(dependencias, ficha.id.valor)),
        declaroMayoriaDeEdad: alta.persona.declaraMayoriaDeEdad,
      },
    });
    const { id, codigo, datosIncompletos } = ficha.instantanea();
    return { trabajadorId: id.valor, terceroId: tercero.id, nombre: alta.registrada.nombre, codigo, datosIncompletos };
  }

  /** La ficha: afiliada solo con DPI y la empresa inscrita; sin cuenta bancaria. */
  private async crearFicha(
    operador: Operador,
    alta: AltaDeUna & { tercero: TerceroParaTrabajador },
  ): Promise<Trabajador> {
    const { persona, lote, tercero } = alta;
    const afiliadoIgss = tercero.tieneDpi && lote.cotizaIgss;
    await revisarFichaNueva(this.dependencias, operador, {
      vecindad: {
        departamentoCodigo: persona.vecindadDepartamentoCodigo,
        municipioCodigo: persona.vecindadMunicipioCodigo,
      },
      fechaDeNacimiento: persona.fechaDeNacimiento,
      fechaDeInicio: lote.solicitud.fechaDeInicio,
      afiliadoIgss,
    });
    const ficha = await this.construirFicha(operador, alta, afiliadoIgss);
    await this.dependencias.trabajadores.agregar(ficha);
    return ficha;
  }

  private async construirFicha(
    operador: Operador,
    alta: AltaDeUna & { tercero: TerceroParaTrabajador },
    afiliadoIgss: boolean,
  ): Promise<Trabajador> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const ahora = new Date();
    return Trabajador.crear(Identificador.desde(operador.empresaId), {
      datos: await this.datosDeLaFicha(alta, { afiliadoIgss, hoy }),
      contexto: contextoDelTercero(alta.tercero),
      declaracion: alta.persona.declaraMayoriaDeEdad ? { usuarioId: operador.usuarioId, fecha: ahora } : null,
      hoy,
      ahora,
      usuarioId: operador.usuarioId,
    });
  }

  private async datosDeLaFicha(
    alta: AltaDeUna & { tercero: TerceroParaTrabajador },
    extra: { afiliadoIgss: boolean; hoy: string },
  ) {
    const { persona, lote, tercero } = alta;
    const motivoSinIgss = tercero.tieneDpi ? MOTIVO_SIN_INSCRIPCION : MOTIVO_SIN_DOCUMENTO;
    return {
      terceroId: tercero.id,
      codigo: await codigoDeTrabajador(this.dependencias, '', extra.hoy),
      sexo: persona.sexo,
      fechaDeNacimiento: persona.fechaDeNacimiento,
      nacionalidad: 'GT',
      estadoCivil: null,
      hijos: null,
      vecindadDepartamentoCodigo: persona.vecindadDepartamentoCodigo,
      vecindadMunicipioCodigo: persona.vecindadMunicipioCodigo,
      afiliadoIgss: extra.afiliadoIgss,
      numeroDeAfiliacion: null,
      motivoSinIgss: extra.afiliadoIgss ? null : motivoSinIgss,
      localidadId: lote.solicitud.localidadId,
      grupoDePagoId: lote.solicitud.grupoDePagoId,
      formaDePago: 'efectivo' as const,
      cuenta: null,
    };
  }

  private async crearRelacion(operador: Operador, ficha: Trabajador, lote: Lote): Promise<RelacionLaboral> {
    const { solicitud, puesto } = lote;
    const relacion = RelacionLaboral.crear(Identificador.desde(operador.empresaId), {
      trabajadorId: ficha.id.valor,
      datos: {
        fechaDeInicio: solicitud.fechaDeInicio,
        tipoDeContrato: solicitud.tipoDeContrato ?? puesto.tipoDeContrato,
        fechaDeFinEstimada: solicitud.fechaDeFinEstimada,
        contratoEscrito: false,
        fechaDeRegistroMintrab: null,
        observaciones: null,
      },
      ubicacion: { localidadId: solicitud.localidadId, grupoDePagoId: solicitud.grupoDePagoId },
    });
    await this.dependencias.relaciones.agregar(relacion);
    return relacion;
  }
}
