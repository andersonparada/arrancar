import type { CargaAnimalDto } from '../aplicacion/casos-uso/reportes/carga-animal.js';
import type { ConteoContraElSistemaDto } from '../aplicacion/casos-uso/reportes/conteo-contra-el-sistema.js';
import type { GanadoAjenoDto } from '../aplicacion/casos-uso/reportes/ganado-ajeno.js';
import type { MortalidadDto } from '../aplicacion/casos-uso/reportes/mortalidad.js';
import type { MovimientoDelHatoDto } from '../aplicacion/casos-uso/reportes/movimiento-del-hato.js';
import type { ExistenciasDelHato, FilaDeExistencias } from '../dominio/existencias-del-hato.js';
import { conNotaDeAlcance, decimal, entero, legible, nombreDeEspecie, siNo, texto } from './excel-de-reportes.js';
import type { ExcelDeReporte } from './excel-de-reportes.js';

const movimiento: ExcelDeReporte<MovimientoDelHatoDto> = {
  nombre: 'Movimiento del hato',
  archivo: 'movimiento-del-hato',
  columnas: [
    ...[texto('propiedad', 'Propiedad'), texto('especie', 'Especie'), texto('categoria', 'Categoría')],
    ...[entero('inicial', 'Inicial'), entero('nacimientos', 'Nacimientos'), entero('compras', 'Compras')],
    ...[entero('otrasAltas', 'Otras altas'), entero('reclasificaciones', 'Reclasificaciones')],
    ...[entero('traslados', 'Traslados entre fincas'), entero('cambiosDePropiedad', 'Cambios de propiedad')],
    ...[entero('ventas', 'Ventas'), entero('muertes', 'Muertes'), entero('robosYExtravios', 'Robos y extravíos')],
    ...[entero('consumo', 'Consumo'), entero('donaciones', 'Donaciones'), entero('devoluciones', 'Devoluciones')],
    ...[entero('final', 'Final'), siNo('cuadra', 'Cuadra')],
  ],
  filas: (datos) =>
    conNotaDeAlcance(
      datos.grupos.flatMap((grupo) => [
        ...grupo.filas.map((fila) => ({
          ...fila,
          ...{ propiedad: legible(grupo.propiedad), especie: nombreDeEspecie(fila.especie) },
          categoria: legible(fila.categoria),
        })),
        { ...grupo.total, propiedad: legible(grupo.propiedad), categoria: 'TOTAL' },
      ]),
      datos.soloFincasAsignadas,
      'propiedad',
    ),
};

const filaDeExistencias = (grupo: string) => (fila: FilaDeExistencias) => ({
  grupo,
  ...{ finca: fila.localidadNombre, especie: nombreDeEspecie(fila.especie), categoria: legible(fila.categoria) },
  ...{ proposito: legible(fila.proposito), porcentajePropio: fila.porcentajePropio ?? '', cabezas: fila.cabezas },
});

const existencias: ExcelDeReporte<ExistenciasDelHato> = {
  nombre: 'Existencias de ganado',
  archivo: 'existencias-de-ganado',
  columnas: [
    ...[texto('grupo', 'Grupo'), texto('finca', 'Finca'), texto('especie', 'Especie')],
    ...[texto('categoria', 'Categoría'), texto('proposito', 'Propósito')],
    ...[texto('porcentajePropio', '% de la empresa'), entero('cabezas', 'Cabezas')],
  ],
  filas: (datos) =>
    conNotaDeAlcance(
      [
        ...datos.propias.map(filaDeExistencias('Propias')),
        ...datos.enSociedad.map(filaDeExistencias('En sociedad')),
        ...datos.ajenoEnLaFinca.map(filaDeExistencias('Ajeno en la finca (no es de la empresa)')),
        { grupo: 'TOTAL PROPIAS', cabezas: datos.totales.propias },
        { grupo: 'De ellas, en finca ajena', cabezas: datos.totales.enFincaAjena },
        { grupo: datos.aviso },
      ],
      datos.soloFincasAsignadas,
      'grupo',
    ),
};

const mortalidad: ExcelDeReporte<MortalidadDto> = {
  nombre: 'Mortalidad',
  archivo: 'mortalidad',
  columnas: [
    ...[texto('propiedad', 'Propiedad'), texto('especie', 'Especie'), texto('categoria', 'Categoría')],
    ...[texto('causa', 'Causa'), entero('muertes', 'Muertes')],
    ...[entero('cabezasQueEstuvieron', 'Cabezas que estaban o entraron'), decimal('porcentaje', '% de mortalidad')],
  ],
  filas: (datos) =>
    conNotaDeAlcance(
      datos.grupos.flatMap((grupo) =>
        grupo.filas.map((fila) => ({
          ...fila,
          ...{ propiedad: legible(grupo.propiedad), especie: nombreDeEspecie(fila.especie) },
          categoria: legible(fila.categoria),
          causa: fila.causa === null ? 'Todas' : legible(fila.causa),
        })),
      ),
      datos.soloFincasAsignadas,
      'propiedad',
    ),
};

const conteo: ExcelDeReporte<ConteoContraElSistemaDto> = {
  nombre: 'Conteo contra el sistema',
  archivo: 'conteo-contra-el-sistema',
  columnas: [
    texto('potrero', 'Potrero'),
    ...[texto('especie', 'Especie'), texto('categoria', 'Categoría'), texto('propiedad', 'Propiedad')],
    ...[entero('cabezasContadas', 'Contadas'), entero('cabezasEnSistema', 'En el sistema')],
    ...[entero('diferencia', 'Diferencia'), texto('clase', 'Resultado'), texto('arete', 'Arete del que faltó')],
  ],
  filas: (datos) => [
    ...datos.cortes.map((c) => ({
      ...c,
      especie: nombreDeEspecie(c.especie),
      categoria: legible(c.categoria),
      propiedad: legible(c.propiedad),
      clase: legible(c.clase),
    })),
    ...filasDeFaltantes(datos),
  ],
};

/** Los que faltaron, con su potrero si el conteo fue por potrero. */
function filasDeFaltantes({ cortes, faltantes }: ConteoContraElSistemaDto) {
  const potreros = new Map(cortes.map((c) => [c.parcelaId, c.potrero]));
  return faltantes.map((f) => ({
    potrero: potreros.get(f.parcelaId) ?? null,
    ...{ especie: nombreDeEspecie(f.especie), categoria: legible(f.categoria), propiedad: legible(f.propiedad) },
    clase: 'Faltó en el conteo',
    arete: f.arete ?? f.diio ?? f.nombre ?? f.animalId,
  }));
}

const enTexto = (especies: Parameters<typeof nombreDeEspecie>[0][]) => especies.map(nombreDeEspecie).join(', ');

const carga: ExcelDeReporte<CargaAnimalDto> = {
  nombre: 'Carga animal',
  archivo: 'carga-animal',
  columnas: [
    ...[texto('finca', 'Finca'), texto('potrero', 'Potrero'), texto('especies', 'Especies')],
    entero('cabezas', 'Cabezas'),
    ...[decimal('unidadesAnimal', 'Unidades animal'), decimal('superficieUtilM2', 'Superficie útil (m²)')],
    ...[decimal('cargaUaPorHa', 'UA por hectárea'), decimal('capacidadUa', 'Capacidad (UA)')],
  ],
  filas: (datos) =>
    conNotaDeAlcance(
      datos.fincas.flatMap((finca) => [
        ...finca.potreros.map((p) => ({
          ...p,
          finca: finca.localidadNombre,
          potrero: `${p.codigo} ${p.nombre}`,
          especies: enTexto(p.especies),
        })),
        { ...finca, finca: finca.localidadNombre, potrero: 'TOTAL DE LA FINCA', especies: enTexto(finca.especies) },
        ...(finca.cabezasEnLotes > 0
          ? [
              {
                finca: finca.localidadNombre,
                potrero: 'En lotes (no entran en la carga)',
                cabezas: finca.cabezasEnLotes,
              },
            ]
          : []),
      ]),
      datos.soloFincasAsignadas,
      'finca',
    ),
};

const detalleDeGanadoAjeno = (f: GanadoAjenoDto['filas'][number]) =>
  f.animales.map((animal) => ({
    ...{ localidadNombre: f.localidadNombre, propietario: f.propietario, arete: animal.arete ?? 'sin arete' },
    ...{ entrada: animal.entrada, salida: animal.salida ?? 'sigue', cabezasDia: animal.cabezasDia },
    criasAlPie: animal.criasAlPie,
  }));

const ajeno: ExcelDeReporte<GanadoAjenoDto> = {
  nombre: 'Ganado ajeno en la finca',
  archivo: 'ganado-ajeno-en-la-finca',
  columnas: [
    ...[texto('localidadNombre', 'Finca'), texto('propietario', 'Propietario'), texto('propiedad', 'Propiedad')],
    ...[texto('porcentajePropio', '% de la empresa'), entero('cabezas', 'Cabezas')],
    ...[entero('cabezasDia', 'Cabezas-día'), decimal('cabezasMes', 'Cabezas-mes')],
    ...[entero('criasAlPie', 'Crías al pie (cabezas-día)'), texto('porCategoria', 'Por categoría')],
    ...[texto('arete', 'Arete'), texto('entrada', 'Entrada'), texto('salida', 'Salida')],
  ],
  filas: (datos) =>
    conNotaDeAlcance(
      [
        ...datos.filas.flatMap((f) => [
          {
            ...f,
            propiedad: legible(f.propiedad),
            porCategoria: f.porCategoria.map((c) => `${legible(c.categoria)}: ${c.cabezasDia}`).join('; '),
          },
          ...detalleDeGanadoAjeno(f),
        ]),
        ...[{ propietario: 'TOTAL', cabezasDia: datos.totalDeCabezasDia, cabezasMes: datos.totalDeCabezasMes }],
        { propietario: 'Los días cuentan el de entrada y no el de salida.' },
        ...(datos.noIncluyeLotes ? [{ propietario: 'No incluye las cabezas ajenas en lotes por cabezas.' }] : []),
      ],
      datos.soloFincasAsignadas,
      'localidadNombre',
    ),
};

export const excelDelHato = { movimiento, existencias, mortalidad, conteo, carga, ajeno };
