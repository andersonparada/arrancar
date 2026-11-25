import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { UsoConFechasInvertidas, UsoInvalido, UsoOtroSinDetalle } from './errores-de-uso.js';
import { textoOpcional } from './reglas-de-parcela.js';

export type UsoId = Identificador<'Uso'>;

/** Lista cerrada de usos (`docs/modulos/diseno-parcelas.md` §3.6). */
export const USOS_DE_PARCELA = [
  'pastoreo',
  'cultivo_anual',
  'cultivo_permanente',
  'plantacion_forestal',
  'bosque',
  'conservacion',
  'infraestructura',
  'cedida_a_terceros',
  'sin_uso',
  'otro',
] as const;
export type UsoDeParcela = (typeof USOS_DE_PARCELA)[number];

/** Lo que escribe el usuario: el uso, entre qué fechas y con qué licencia del INAB, si la hay. */
export interface DatosDeUso {
  uso: UsoDeParcela;
  detalle: string | null;
  desde: string;
  /** Nulo mientras el uso siga vigente. */
  hasta: string | null;
  licenciaInab: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeUso extends DatosDeUso {
  id: UsoId;
  empresaId: Identificador<'Empresa'>;
  parcelaId: string;
  /** El contrato otorgado que abrió este uso (`cedida_a_terceros`); lo llena el contrato otorgado que lo abre. */
  contratoId: string | null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function fechaValida(fecha: string, campo: string): string {
  if (!FECHA.test(fecha) || Number.isNaN(Date.parse(fecha)))
    throw new UsoInvalido(`"${campo}" no es una fecha válida.`);
  return fecha;
}

/** Limpia los textos y revisa que el período tenga sentido. */
function datosValidos(datos: DatosDeUso): DatosDeUso {
  if (!USOS_DE_PARCELA.includes(datos.uso)) throw new UsoInvalido('El uso no está en la lista.');
  const detalle = textoOpcional(datos.detalle, 'Detalle', 120);
  if (datos.uso === 'otro' && detalle === null) throw new UsoOtroSinDetalle();
  const desde = fechaValida(datos.desde, 'Desde');
  const hasta = datos.hasta === null ? null : fechaValida(datos.hasta, 'Hasta');
  if (hasta !== null && hasta < desde) throw new UsoConFechasInvertidas();
  return {
    uso: datos.uso,
    detalle,
    desde,
    hasta,
    licenciaInab: textoOpcional(datos.licenciaInab, 'Licencia del INAB', 60),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 300),
  };
}

/** Un período de uso de una parcela. No se anula: se corrige cerrándolo o eliminándolo (queda en la auditoría). */
export class Uso extends Entidad<UsoId> {
  private constructor(private propiedades: PropiedadesDeUso) {
    super(propiedades.id);
  }

  /**
   * @throws UsoInvalido, UsoOtroSinDetalle o UsoConFechasInvertidas si los datos no sirven.
   */
  static abrir(
    contexto: { empresaId: Identificador<'Empresa'>; parcelaId: string; contratoId?: string },
    datos: DatosDeUso,
  ): Uso {
    return new Uso({
      ...datosValidos(datos),
      id: Identificador.nuevo(),
      empresaId: contexto.empresaId,
      parcelaId: contexto.parcelaId,
      contratoId: contexto.contratoId ?? null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeUso): Uso {
    return new Uso(propiedades);
  }

  /**
   * Fija la fecha final del período.
   * @throws UsoInvalido si no es una fecha; UsoConFechasInvertidas si es anterior al inicio.
   */
  cerrar(hasta: string): void {
    const fecha = fechaValida(hasta, 'Hasta');
    if (fecha < this.propiedades.desde) throw new UsoConFechasInvertidas();
    this.propiedades = { ...this.propiedades, hasta: fecha };
  }

  instantanea(): Readonly<PropiedadesDeUso> {
    return { ...this.propiedades };
  }
}
