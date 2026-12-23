import { Entidad } from '../../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DatosDeCuadrilla, PropiedadesDeCuadrilla } from './datos-de-cuadrilla.js';
import { CuadrillaCerrada, CuadrillaInvalida, FechaFueraDeLaCuadrilla } from './errores-de-cuadrilla.js';
import { validarCuadrilla } from './reglas-de-cuadrilla.js';

export type CuadrillaId = Identificador<'Cuadrilla'>;

export interface OpcionesDeCuadrilla {
  encargadoObligatorio: boolean;
}

/** Un grupo de personas que trabaja junto, propio o de un contratista. Sus jornadas van aparte. */
export class Cuadrilla extends Entidad<CuadrillaId> {
  private constructor(private propiedades: PropiedadesDeCuadrilla) {
    super(propiedades.id);
  }

  /** @throws CuadrillaInvalida */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeCuadrilla, opciones: OpcionesDeCuadrilla): Cuadrilla {
    const estado = 'abierta';
    return new Cuadrilla({ ...validarCuadrilla(datos, opciones), id: Identificador.nuevo(), empresaId, estado });
  }

  static reconstruir(propiedades: PropiedadesDeCuadrilla): Cuadrilla {
    return new Cuadrilla(propiedades);
  }

  /** La clase no se cambia. @throws CuadrillaInvalida */
  cambiarDatos(datos: DatosDeCuadrilla, opciones: OpcionesDeCuadrilla): void {
    if (datos.clase !== this.propiedades.clase) {
      throw new CuadrillaInvalida('La clase de una cuadrilla no se cambia: cree otra.', 'clase');
    }
    const nuevos = validarCuadrilla(datos, opciones);
    if (this.propiedades.estado === 'cerrada' && nuevos.vigenteHasta === null) {
      throw new CuadrillaInvalida('Una cuadrilla cerrada lleva su fecha final: reábrala primero.', 'vigenteHasta');
    }
    this.propiedades = { ...this.propiedades, ...nuevos };
  }

  /** La vigencia debe cubrir las jornadas ya anotadas. @throws FechaFueraDeLaCuadrilla */
  exigirQueCubra(fechas: { primera: string | null; ultima: string | null }): void {
    const { vigenteDesde, vigenteHasta } = this.propiedades;
    if (fechas.primera !== null && fechas.primera < vigenteDesde) {
      throw new FechaFueraDeLaCuadrilla(`Ya hay jornadas desde el ${fechas.primera}.`, 'vigenteDesde');
    }
    if (fechas.ultima !== null && vigenteHasta !== null && fechas.ultima > vigenteHasta) {
      throw new FechaFueraDeLaCuadrilla(`Ya hay jornadas hasta el ${fechas.ultima}.`, 'vigenteHasta');
    }
  }

  /** @throws CuadrillaCerrada, FechaFueraDeLaCuadrilla */
  exigirQueAdmitaLaFecha(fecha: string): void {
    const { estado, vigenteDesde, vigenteHasta } = this.propiedades;
    if (estado === 'cerrada') throw new CuadrillaCerrada();
    if (fecha < vigenteDesde || (vigenteHasta !== null && fecha > vigenteHasta)) throw new FechaFueraDeLaCuadrilla();
  }

  /** @throws FechaFueraDeLaCuadrilla si la fecha deja jornadas fuera o es anterior al inicio. */
  cerrar(vigenteHasta: string, ultimaJornada: string | null): void {
    const { vigenteDesde } = this.propiedades;
    if (vigenteHasta < vigenteDesde || (ultimaJornada !== null && vigenteHasta < ultimaJornada)) {
      throw new FechaFueraDeLaCuadrilla(
        'La fecha de cierre no puede ser anterior a su última jornada.',
        'vigenteHasta',
      );
    }
    this.propiedades = { ...this.propiedades, estado: 'cerrada', vigenteHasta };
  }

  /** @throws FechaFueraDeLaCuadrilla si la fecha deja jornadas fuera o es anterior al inicio. */
  reabrir(vigenteHasta: string | null, ultimaJornada: string | null): void {
    if (vigenteHasta !== null && vigenteHasta < this.propiedades.vigenteDesde) {
      throw new FechaFueraDeLaCuadrilla('La fecha final no puede ser anterior a la inicial.', 'vigenteHasta');
    }
    this.propiedades = { ...this.propiedades, estado: 'abierta', vigenteHasta };
    this.exigirQueCubra({ primera: null, ultima: ultimaJornada });
  }

  instantanea(): Readonly<PropiedadesDeCuadrilla> {
    return { ...this.propiedades };
  }
}
