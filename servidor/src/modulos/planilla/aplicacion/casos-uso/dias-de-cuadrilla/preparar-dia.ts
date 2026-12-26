import type { CuadrillaDeLaPropuesta } from '../../puertos/puertos-de-dias.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { precioQueRige } from '../../../dominio/reglas-de-precio.js';
import type * as dto from '../../dto/dia-de-cuadrilla.dto.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { filasDePersonas } from './filas-de-personas.js';
import { horarioDeLaFecha, puedeResponderElHorario } from './horario-del-dia.js';
import {
  formaDeLaPantalla,
  lugaresDeLaPantalla,
  tarjetasQueSeProponen,
  type LugaresDeLaPantalla,
} from './siembras-de-la-pantalla.js';
import { cuadrillaDelDia } from './revisar-el-dia.js';

const DIA_EN_MILISEGUNDOS = 86_400_000;
/** Cuánto atrás se mira para saber si una cantidad es rara. */
const DIAS_DE_HISTORIA = 30;
const haceDias = (fecha: string, dias: number) =>
  new Date(Date.parse(fecha) - dias * DIA_EN_MILISEGUNDOS).toISOString().slice(0, 10);

/** Las fichas que el borrador ya traía; su contenido se guardó validado, pero aquí no se confía en su forma. */
function anotadasEn(borrador: dto.BorradorDeLaPantalla | null): string[] {
  const personas = (borrador?.contenido as { personas?: { trabajadorId?: unknown }[] } | undefined)?.personas ?? [];
  return personas.flatMap(({ trabajadorId }) => (typeof trabajadorId === 'string' ? [trabajadorId] : []));
}

/** Sin siembras donde elegir, la pantalla no recibe el dato. */
const conSiembras = <T>(siembras: T[]) => (siembras.length > 0 ? { siembras } : {});

export class PrepararDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Todo lo que la pantalla necesita en una sola petición: la gente y las labores propuestas, las formas que se pueden
   * elegir, si el día ya está anotado y la última semana. Sin precios ni cantidades.
   * @throws RecursoNoEncontrado, JornadaEnFechaFutura, FechaFueraDeLaCuadrilla…
   */
  ejecutar(
    operador: Operador,
    consulta: dto.ConsultaDeLaPantalla,
    permisos: dto.PermisosDelDia,
  ): Promise<dto.PantallaDelDiaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => ({
      ...(await this.pantalla(operador, consulta)),
      horario: await this.horario(operador, consulta, permisos),
    }));
  }

  private async pantalla(
    operador: Operador,
    consulta: dto.ConsultaDeLaPantalla,
  ): Promise<Omit<dto.PantallaDelDiaDto, 'horario'>> {
    const { nombre, grupoDePagoId } = await cuadrillaDelDia(this.dependencias, operador, consulta);
    const { localidadId, fecha, cuadrillaId } = consulta;
    const [de, { consultas, propuesta }] = [{ cuadrillaId, localidadId, fecha, grupoDePagoId }, this.dependencias];
    const diaId = (await consultas.anotado(cuadrillaId, localidadId, fecha))?.id ?? null;
    const lugares = await lugaresDeLaPantalla(this.dependencias, operador, consulta);
    const { tarjetas, ...personas } = await this.conElBorrador(operador, de);
    return {
      cuadrilla: { id: cuadrillaId, nombre },
      localidadId,
      fecha,
      diaId,
      hayJornada: await consultas.hayJornada(cuadrillaId, localidadId, fecha),
      ...personas,
      tarjetas: tarjetasQueSeProponen(tarjetas, lugares),
      ultimoConGente: await this.ultimoConGente(de, personas.personas),
      gentePosteriorDesde: await propuesta.gentePosteriorDesde(de),
      ...conSiembras(lugares.siembras),
      formas: await this.formas(de, lugares),
      semana: await this.semana(de),
    };
  }

  private async horario(
    operador: Operador,
    consulta: dto.ConsultaDeLaPantalla,
    permisos: dto.PermisosDelDia,
  ): Promise<dto.HorarioDelDiaDto> {
    const { modo, horas } = await horarioDeLaFecha(this.dependencias, consulta);
    return { modo, horas, puedeResponder: await puedeResponderElHorario(this.dependencias, operador, permisos) };
  }

  private async conElBorrador(operador: Operador, de: CuadrillaDeLaPropuesta) {
    const borrador = await this.borrador(operador, de);
    return { ...(await this.personasYTarjetas(de, anotadasEn(borrador))), borrador };
  }

  /** En las tarjetas solo van los identificadores de quienes la lista ya muestra. */
  private async personasYTarjetas(
    de: CuadrillaDeLaPropuesta,
    enElBorrador: string[],
  ): Promise<Pick<dto.PantallaDelDiaDto, 'personas' | 'omitidas' | 'tarjetas'>> {
    const propuestas = await this.dependencias.propuesta.personas(de);
    const yaPropuestas = new Set(propuestas.map(({ trabajadorId }) => trabajadorId));
    // Quien se agregó buscando tiene que volver a la lista para recuperar el borrador.
    const agregadas = enElBorrador.filter((id) => !yaPropuestas.has(id));
    propuestas.push(...agregadas.map((trabajadorId) => ({ trabajadorId, prestado: true, contratado: true })));
    const { personas, omitidas } = await filasDePersonas(this.dependencias, propuestas, de.fecha);
    const enLaLista = new Set(personas.map(({ trabajadorId }) => trabajadorId));
    const tarjetas = await this.dependencias.propuesta.tarjetas(de);
    return {
      personas,
      omitidas,
      tarjetas: tarjetas.map((t) => ({ ...t, personas: t.personas.filter((id) => enLaLista.has(id)) })),
    };
  }

  /** Solo con quienes la lista muestra: no se dice de nadie a quien el usuario no ve. */
  private async ultimoConGente(
    de: CuadrillaDeLaPropuesta,
    lista: dto.PersonaDeLaPantalla[],
  ): Promise<dto.PantallaDelDiaDto['ultimoConGente']> {
    const ultimo = await this.dependencias.propuesta.ultimoConGente(de);
    const enLaLista = new Set(lista.map(({ trabajadorId }) => trabajadorId));
    return ultimo && { ...ultimo, personas: ultimo.personas.filter((id) => enLaLista.has(id)) };
  }

  private async borrador(
    { empresaId, usuarioId }: Operador,
    { cuadrillaId, localidadId, fecha }: dto.ConsultaDeLaPantalla,
  ): Promise<dto.BorradorDeLaPantalla | null> {
    const llave = { empresaId, usuarioId, cuadrillaId, localidadId, fecha };
    const borrador = await this.dependencias.borradores.buscar(llave);
    return borrador && { ...borrador, guardadoEn: borrador.guardadoEn.toISOString() };
  }

  private async formas(de: CuadrillaDeLaPropuesta, lugares: LugaresDeLaPantalla): Promise<dto.FormaDeLaPantalla[]> {
    const { propuesta, precios } = this.dependencias;
    const { localidadId, fecha } = de;
    const antes = await propuesta.cantidadesDeAntes(de, haceDias(fecha, DIAS_DE_HISTORIA));
    const formas = await propuesta.formas();
    const vigentes = await precios.vigentes(formas.map(({ formaDeLaborId }) => formaDeLaborId));
    return formas.map((forma) => {
      const destino = { formaDeLaborId: forma.formaDeLaborId, localidadId, fecha };
      const tienePrecio = forma.usaJornalDeLaPersona || precioQueRige(vigentes, destino) !== null;
      const suyas = antes.get(forma.formaDeLaborId);
      return { ...formaDeLaPantalla(forma, lugares), tienePrecio, ...(suyas ? { antes: suyas } : {}) };
    });
  }

  private async semana(de: CuadrillaDeLaPropuesta): Promise<dto.PantallaDelDiaDto['semana']> {
    const anotados = await this.dependencias.propuesta.diasEntre(de, haceDias(de.fecha, 6));
    const porFecha = new Map(anotados.map(({ fecha, diaId }) => [fecha, diaId]));
    return Array.from({ length: 7 }, (_, i) => haceDias(de.fecha, 6 - i)).map((fecha) => ({
      fecha,
      diaId: porFecha.get(fecha) ?? null,
    }));
  }
}
