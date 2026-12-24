import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { claveDelTope, INCISOS_CON_TOPE, type IncisoConTope } from './dominio/incisos-fiscales.js';

const porcentaje = z.number().min(0).max(100).multipleOf(0.01);
const monto = z.number().nonnegative().multipleOf(0.01);

/** Los porcentajes máximos de ley (art. 28 y 33 del ISR): `docs/modulos/diseno-activos-fijos.md` §10.4. */
export const TOPES_POR_OMISION: Readonly<Record<IncisoConTope, number>> = {
  edificios: 5,
  plantaciones: 15,
  instalaciones_y_mobiliario: 20,
  maquinaria_y_vehiculos: 20,
  computo: 33.33,
  herramientas: 25,
  reproductores: 25,
  otros_muebles: 10,
  intangibles: 20,
  llave: 10,
};

/** Tope de ley de un inciso: la ley es igual para todas las empresas, así que solo soporte lo cambia. */
const topeDe = (inciso: IncisoConTope): DefinicionConfiguracion =>
  definirConfiguracion({
    clave: claveDelTope(inciso),
    descripcion: `Porcentaje fiscal máximo de depreciación o amortización por ley para el inciso «${inciso}».`,
    esquema: porcentaje,
    predeterminado: TOPES_POR_OMISION[inciso],
    niveles: ['instalacion'],
    publica: false,
  });

const siONo = (clave: string, descripcion: string): DefinicionConfiguracion =>
  definirConfiguracion({
    clave,
    descripcion,
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
    publica: false,
  });

/** CT-ORI-g: cómo se proponen y avisan las salidas de la puente de compras de activos. */
const configuracionDeSalidas: DefinicionConfiguracion[] = [
  siONo(
    'activos-fijos.bandeja.avisar_nota_sin_marca',
    'Avisar al aplicar a un activo una nota de crédito que rebajó el gasto y no el activo.',
  ),
  definirConfiguracion({
    clave: 'activos-fijos.bandeja.causa_al_descartar_compra_anterior',
    descripcion: 'Qué causa se propone al descartar una compra anterior al inicio de la empresa.',
    esquema: z.enum(['saldos_iniciales', 'gasto', 'ninguna']),
    predeterminado: 'saldos_iniciales',
    niveles: ['cuenta', 'empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.costos.procedencia_propuesta',
    descripcion: 'Si en un costo manual se propone de dónde sale, según su clase de costo, o se obliga a elegir.',
    esquema: z.enum(['segun_clase', 'ninguna']),
    predeterminado: 'segun_clase',
    niveles: ['cuenta', 'empresa'],
    publica: false,
  }),
  siONo(
    'activos-fijos.bandeja.avisar_nota_de_factura_capitalizada',
    'Avisar al descartar una nota de crédito cuya factura ya está en un activo.',
  ),
];

/** Los topes de ley de los incisos que se deprecian, y los ajustes de cada empresa o instalación. */
export const configuracionDeActivosFijos: DefinicionConfiguracion[] = [
  ...INCISOS_CON_TOPE.map(topeDe),
  definirConfiguracion({
    clave: 'activos-fijos.depreciacion.primer_mes',
    descripcion:
      'Desde qué mes se deprecia un bien: el mes en que se pone en uso (el de la baja no se deprecia) o el mes siguiente (el de la baja sí).',
    esquema: z.enum(['mes_de_inicio', 'mes_siguiente']),
    predeterminado: 'mes_de_inicio',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.capitalizacion.umbral',
    descripcion:
      'Costo (en quetzales) bajo el cual una línea de la bandeja se propone como gasto o bien de control; 0 es sin umbral. Lo fija la empresa con su contador.',
    esquema: monto,
    predeterminado: 0,
    niveles: ['empresa'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.codigos.prefijo',
    descripcion: 'Prefijo del código que se propone al dar de alta un activo (el correlativo sigue después).',
    esquema: z.string().trim().max(10),
    predeterminado: 'AF-',
    niveles: ['empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.construccion.meses_de_aviso',
    descripcion: 'Meses después de los cuales una obra en construcción sin cerrar aparece como hallazgo del cierre.',
    esquema: z.number().int().positive(),
    predeterminado: 12,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.documentos.nombre_de_responsiva',
    descripcion: 'Título de la boleta de traslado, que es también la responsiva de quien recibe los bienes.',
    esquema: z.string().trim().min(1).max(60),
    predeterminado: 'Responsiva de bienes',
    niveles: ['empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'activos-fijos.bodega.meses_de_aviso',
    descripcion:
      'Meses en la bodega de activos después de los cuales un bien se resalta en el reporte y aparece como hallazgo del cierre (deterioro, NIIF sección 27).',
    esquema: z.number().int().positive(),
    predeterminado: 6,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  ...configuracionDeSalidas,
];
