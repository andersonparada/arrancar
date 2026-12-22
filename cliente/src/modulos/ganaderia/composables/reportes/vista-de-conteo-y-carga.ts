import type { CargaAnimal, CargaDeUnaFinca, ConteoContraElSistema } from '../../servicios/reportes.api';
import { NOMBRES_DE_CLASE, textoDeDiferencia, tituloDeConteo } from '../conteos/textos-de-conteos';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  enteroTexto,
  fila,
  nombreDeEspecie,
  nombreDePropiedad,
  type FilaDeVista,
  type SeccionDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_DEL_CONTEO = [
  ...[col('especie', 'Especie'), col('categoria', 'Categoría'), col('propiedad', 'Propiedad')],
  ...[col('contadas', 'Contadas', 'entero'), col('sistema', 'En el sistema', 'entero')],
  ...[col('diferencia', 'Diferencia'), col('resultado', 'Resultado')],
];

const COLUMNAS_DE_FALTANTES = [
  ...[col('animal', 'Animal'), col('especie', 'Especie'), col('categoria', 'Categoría')],
  col('propiedad', 'Propiedad'),
];

const COLUMNA_DE_POTRERO = col('potrero', 'Potrero');

/** La columna «Potrero» solo tiene sentido en un conteo por potrero. */
const conPotrero = (datos: ConteoContraElSistema, columnas: typeof COLUMNAS_DEL_CONTEO) =>
  datos.conteo.alcance === 'potrero' ? [COLUMNA_DE_POTRERO, ...columnas] : columnas;

function filasDelConteo({ cortes }: ConteoContraElSistema): FilaDeVista[] {
  return cortes.map((c) =>
    fila(
      {
        potrero: c.potrero,
        especie: nombreDeEspecie(c.especie),
        categoria: categoriaLegible(c.categoria),
        propiedad: nombreDePropiedad(c.propiedad),
        contadas: c.cabezasContadas,
        sistema: c.cabezasEnSistema,
        diferencia: textoDeDiferencia(c.diferencia),
        resultado: NOMBRES_DE_CLASE[c.clase],
      },
      c.clase === 'cuadra' ? undefined : 'alerta',
    ),
  );
}

function seccionDeFaltantes(datos: ConteoContraElSistema): SeccionDeVista {
  const potreros = new Map(datos.cortes.map((c) => [c.parcelaId, c.potrero]));
  return {
    titulo: 'Animales que el sistema tenía y no se vieron',
    columnas: conPotrero(datos, COLUMNAS_DE_FALTANTES),
    filas: datos.faltantes.map((a) =>
      fila({
        potrero: potreros.get(a.parcelaId) ?? null,
        animal: [a.arete ?? a.diio ?? 'Sin arete', a.nombre].filter(Boolean).join(' · '),
        especie: nombreDeEspecie(a.especie),
        categoria: categoriaLegible(a.categoria),
        propiedad: nombreDePropiedad(a.propiedad),
      }),
    ),
  };
}

/** «Conteo contra el sistema» (§13): por categoría, lo contado contra lo que el sistema tenía ese día. */
export function vistaDelConteo(datos: ConteoContraElSistema): VistaDeReporte {
  const { conteo } = datos;
  const diferencia = conteo.totalEnSistema === null ? null : conteo.totalContadas - conteo.totalEnSistema;
  return {
    encabezado: [`Conteo de ${tituloDeConteo(conteo)}`, `A cargo de ${conteo.responsable}`],
    avisos: [],
    cifras: [
      { etiqueta: 'Contadas', valor: enteroTexto(conteo.totalContadas), destacada: true },
      { etiqueta: 'En el sistema', valor: conteo.totalEnSistema === null ? '—' : enteroTexto(conteo.totalEnSistema) },
      { etiqueta: 'Diferencia', valor: diferencia === null ? '—' : textoDeDiferencia(diferencia) },
    ],
    secciones: conFilas([
      {
        titulo: null,
        columnas: conPotrero(datos, COLUMNAS_DEL_CONTEO),
        filas: filasDelConteo(datos),
        vacio: 'El conteo no tiene líneas.',
      },
      seccionDeFaltantes(datos),
    ]),
  };
}

const COLUMNAS_DE_CARGA = [
  ...[col('potrero', 'Potrero'), col('especies', 'Especies'), col('cabezas', 'Cabezas', 'entero')],
  ...[col('unidades', 'Unidades animal', 'decimal'), col('hectareas', 'Superficie útil (ha)', 'decimal')],
  ...[col('carga', 'UA por hectárea', 'decimal'), col('capacidad', 'Capacidad (UA)', 'decimal')],
];

const aHectareas = (m2: number | string | null): number | null => (m2 === null ? null : Number(m2) / 10000);

const especiesDe = (especies: Parameters<typeof nombreDeEspecie>[0][]): string =>
  especies.map(nombreDeEspecie).join(', ');

function seccionDeUnaFinca(finca: CargaDeUnaFinca): SeccionDeVista {
  const potreros = finca.potreros.map((p) =>
    fila({
      potrero: `${p.codigo} ${p.nombre}`,
      especies: especiesDe(p.especies),
      cabezas: p.cabezas,
      unidades: p.unidadesAnimal,
      hectareas: aHectareas(p.superficieUtilM2),
      carga: p.cargaUaPorHa,
      capacidad: p.capacidadUa === null ? null : Number(p.capacidadUa),
    }),
  );
  const total = fila(
    {
      potrero: 'Total de la finca',
      especies: especiesDe(finca.especies),
      cabezas: finca.cabezas,
      unidades: finca.unidadesAnimal,
      hectareas: aHectareas(finca.superficieUtilM2),
      carga: finca.cargaUaPorHa,
    },
    'total',
  );
  return { titulo: finca.localidadNombre, columnas: COLUMNAS_DE_CARGA, filas: [...potreros, total] };
}

/** «Carga animal» (§13): UA por hectárea por potrero y por finca a una fecha. */
export function vistaDeCargaAnimal(datos: CargaAnimal): VistaDeReporte {
  const sinMedir = datos.fincas.some((f) => f.potreros.some((p) => p.cargaUaPorHa === null));
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      ...(sinMedir
        ? ['Un potrero sin superficie útil medida no calcula su carga: anótela en la ficha del potrero.']
        : []),
    ],
    cifras: [],
    secciones: conFilas(datos.fincas.map(seccionDeUnaFinca)),
  };
}
