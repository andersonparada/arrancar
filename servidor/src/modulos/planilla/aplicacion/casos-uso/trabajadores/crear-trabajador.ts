import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DatosDeCondicion } from '../../../dominio/datos-de-condicion.js';
import { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { Trabajador } from '../../../dominio/trabajador.js';
import type { FichaDeTrabajador, SolicitudDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import type { TerceroParaTrabajador } from '../../puertos/puertos-de-la-ficha.js';
import { exigirCuentaAusente } from '../../proyector-de-trabajadores.js';
import { agregarCondicion } from '../condiciones/agregar-condicion.js';
import { auditarAntiguedadElegida, revisarAntiguedadElegida } from './motivo-de-antiguedad.js';
import { contextoDelTercero, exigirPersonaActiva, revisarFichaNueva } from './ayudas-de-la-ficha.js';
import {
  fichaDe,
  fichaParaAuditar,
  RECURSO_DE_TRABAJADORES,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

/** El código de la ficha: el escrito o, si falta, el siguiente consecutivo (`T00001`). */
export async function codigoDeTrabajador(
  dependencias: Pick<DependenciasDeTrabajadores, 'correlativos'>,
  escrito: string,
  hoy: string,
): Promise<string> {
  if (escrito.trim() !== '') return escrito;
  const { numero } = await dependencias.correlativos.siguiente(RECURSO_DE_TRABAJADORES, hoy);
  return `T${String(numero).padStart(5, '0')}`;
}

export class CrearTrabajador {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Da de alta a una persona de Terceros con su primera relación laboral y su primera condición (copiada del puesto).
   * La declaración de mayoría de edad la pone el servidor con el usuario de la sesión. Queda auditado.
   * @throws AccesoDenegado si pide la cuenta bancaria sin el permiso; MontosSinPermiso si manda montos sin `montos.ver`.
   * @throws TrabajadorInvalido, EdadMinima, MayoriaDeEdadRequerida, MotivoSinIgssRequerido o CuentaSinDpi si un dato no cumple.
   * @throws SinIgssNoPermitido si la empresa no admite trabajadores sin afiliación.
   * @throws RecursoDuplicado si la persona ya es trabajadora de la empresa.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeTrabajador,
    vista: VistaDelTrabajador,
  ): Promise<FichaDeTrabajador> {
    exigirCuentaAusente(solicitud.trabajador.cuenta, vista);
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const tercero = await this.revisar(operador, solicitud);
      const datos = await dependencias.preparador.preparar(
        { ...solicitud.condicion, vigenteDesde: solicitud.relacion.fechaDeInicio },
        { ...vista, tieneNit: tercero.tieneNit },
      );
      const ficha = await this.registrarFicha(operador, { solicitud, tercero });
      await this.abrirRelacion(operador, { ficha, solicitud, datos });
      const trabajadorId = ficha.id.valor;
      await this.auditarAlta(trabajadorId);
      const completa = await fichaDe(dependencias, operador, { trabajadorId, vista });
      return { ...completa, avisosDeCondicion: await dependencias.avisosDeCondicion.de(operador, datos, vista) };
    });
  }

  private async auditarAlta(trabajadorId: string): Promise<void> {
    const anterior = await fichaParaAuditar(this.dependencias, trabajadorId);
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'crear',
      anterior,
    });
  }

  private async revisar(operador: Operador, { trabajador, relacion }: SolicitudDeTrabajador) {
    const tercero = await this.dependencias.terceros.obtener(trabajador.terceroId);
    exigirPersonaActiva(tercero);
    await revisarFichaNueva(this.dependencias, operador, {
      vecindad: {
        departamentoCodigo: trabajador.vecindadDepartamentoCodigo,
        municipioCodigo: trabajador.vecindadMunicipioCodigo,
      },
      fechaDeNacimiento: trabajador.fechaDeNacimiento,
      fechaDeInicio: relacion.fechaDeInicio,
      afiliadoIgss: trabajador.afiliadoIgss,
    });
    return tercero;
  }

  private async registrarFicha(
    operador: Operador,
    { solicitud, tercero }: { solicitud: SolicitudDeTrabajador; tercero: TerceroParaTrabajador },
  ): Promise<Trabajador> {
    const { trabajador, condicion } = solicitud;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const ahora = new Date();
    const ficha = Trabajador.crear(Identificador.desde(operador.empresaId), {
      datos: {
        ...trabajador,
        codigo: await codigoDeTrabajador(this.dependencias, trabajador.codigo, hoy),
        localidadId: condicion.localidadId,
        grupoDePagoId: condicion.grupoDePagoId,
        cuenta: trabajador.cuenta ?? null,
      },
      contexto: contextoDelTercero(tercero),
      declaracion: solicitud.declaraMayoriaDeEdad ? { usuarioId: operador.usuarioId, fecha: ahora } : null,
      hoy,
      ahora,
      usuarioId: operador.usuarioId,
    });
    await this.dependencias.trabajadores.agregar(ficha);
    return ficha;
  }

  private async abrirRelacion(
    operador: Operador,
    { ficha, solicitud, datos }: { ficha: Trabajador; solicitud: SolicitudDeTrabajador; datos: DatosDeCondicion },
  ): Promise<void> {
    const { motivoDeLaAntiguedad, ...propios } = solicitud.relacion;
    const propuesta = propios.fechaDeInicio;
    const elegida = revisarAntiguedadElegida({
      solicitada: propios.antiguedadDesde,
      propuesta,
      motivo: motivoDeLaAntiguedad,
    });
    const relacion = RelacionLaboral.crear(Identificador.desde(operador.empresaId), {
      trabajadorId: ficha.id.valor,
      datos: { ...propios, antiguedadDesde: elegida.antiguedadDesde },
      ubicacion: { localidadId: datos.localidadId, grupoDePagoId: datos.grupoDePagoId },
    });
    await this.dependencias.relaciones.agregar(relacion);
    await agregarCondicion(this.dependencias, { operador, trabajador: ficha, relacion, datos });
    await auditarAntiguedadElegida(this.dependencias.auditoria, { trabajadorId: ficha.id.valor, propuesta, elegida });
  }
}
