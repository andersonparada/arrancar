import type { BajasConSoporteDto } from '../aplicacion/casos-uso/reportes/bajas-con-soporte.js';
import type { ComprasYVentasDto } from '../aplicacion/casos-uso/reportes/compras-y-ventas.js';
import type { GananciaDePesoDto } from '../aplicacion/casos-uso/reportes/ganancia-de-peso.js';
import type { GuiasDeMovilizacionDto } from '../aplicacion/casos-uso/reportes/guias-de-movilizacion.js';
import type { IndicadoresReproductivosDto } from '../aplicacion/casos-uso/reportes/indicadores-reproductivos.js';
import type { KardexDelAnimalDto } from '../aplicacion/casos-uso/reportes/kardex-del-animal.js';
import type { RetirosVigentesDto } from '../aplicacion/casos-uso/reportes/retiros-vigentes.js';
import type { BalanceDeLeche } from '../dominio/balance-de-leche.js';
import { decimal, entero, fecha, legible, siNo, texto, type ExcelDeReporte } from './excel-de-reportes.js';

const bajas: ExcelDeReporte<BajasConSoporteDto> = {
  nombre: 'Bajas con su soporte',
  archivo: 'bajas-con-soporte',
  columnas: [
    ...[fecha('fecha', 'Fecha'), texto('tipo', 'Tipo'), texto('causa', 'Causa'), texto('animalArete', 'Arete')],
    ...[
      entero('cabezas', 'Cabezas'),
      texto('soporte', 'Soporte'),
      siNo('posibleIvaPorFaltante', 'Posible IVA por faltante'),
    ],
    ...[siNo('retiroForzado', 'Retiro forzado'), texto('observaciones', 'Observaciones')],
  ],
  filas: (datos) =>
    datos.bajas.map((b) => ({ ...b, tipo: legible(b.tipo), causa: legible(b.causa), soporte: legible(b.soporte) })),
};

const compras: ExcelDeReporte<ComprasYVentasDto> = {
  nombre: 'Compras y ventas de ganado',
  archivo: 'compras-y-ventas-de-ganado',
  columnas: [
    ...[
      texto('clase', 'Clase'),
      entero('numero', 'Número'),
      fecha('fecha', 'Fecha'),
      texto('tercero', 'Proveedor o cliente'),
    ],
    ...[
      entero('cabezas', 'Cabezas'),
      decimal('pesoTotalKg', 'Peso total (kg)'),
      decimal('precioTotal', 'Precio total'),
    ],
    ...[texto('moneda', 'Moneda'), siNo('conDocumentoFiscal', 'Con documento fiscal'), texto('guia', 'Guía')],
  ],
  filas: (datos) => [
    ...datos.compras.map((c) => ({
      ...{ clase: 'Compra', numero: c.numero, fecha: c.fecha, tercero: c.proveedor, cabezas: c.cabezas },
      ...{ pesoTotalKg: c.pesoTotalKg, precioTotal: c.precioTotal, moneda: c.moneda },
      conDocumentoFiscal: c.lineasDelLibro > 0,
      guia: c.guiaDeMovilizacion,
    })),
    ...datos.ventas.map((v) => ({
      ...{ clase: 'Venta', numero: v.numero, fecha: v.fecha, tercero: v.cliente, cabezas: v.cabezas },
      ...{ pesoTotalKg: v.pesoTotalKg, precioTotal: v.precioTotal, moneda: v.moneda },
      conDocumentoFiscal: v.documentoDeVentaId !== null && !v.documentoAnulado,
      guia: v.guiaDeMovilizacion,
    })),
  ],
};

const guias: ExcelDeReporte<GuiasDeMovilizacionDto> = {
  nombre: 'Guías de movilización',
  archivo: 'guias-de-movilizacion',
  columnas: [
    ...[texto('origen', 'Origen'), texto('numero', 'Número'), fecha('fecha', 'Fecha'), entero('cabezas', 'Cabezas')],
    ...[texto('guiaDeMovilizacion', 'Guía'), fecha('fechaDeLaGuia', 'Fecha de la guía'), siNo('tieneGuia', 'Con guía')],
  ],
  filas: (datos) => datos.filas.map((f) => ({ ...f, origen: legible(f.origen) })),
};

const retiros: ExcelDeReporte<RetirosVigentesDto> = {
  nombre: 'Retiros vigentes',
  archivo: 'retiros-vigentes',
  columnas: [
    ...[texto('arete', 'Arete'), fecha('retiroDeLecheHasta', 'Retiro de leche hasta')],
    ...[fecha('retiroDeCarneHasta', 'Retiro de carne hasta')],
  ],
  filas: (datos) => datos.animales,
};

const ganancia: ExcelDeReporte<GananciaDePesoDto> = {
  nombre: 'Ganancia de peso',
  archivo: 'ganancia-de-peso',
  columnas: [
    ...[texto('tipo', 'Clase'), texto('arete', 'Arete o lote'), texto('categoria', 'Categoría'), texto('lote', 'Lote')],
    ...[decimal('pesoInicialKg', 'Peso inicial (kg)'), decimal('pesoFinalKg', 'Peso final (kg)')],
    ...[entero('dias', 'Días'), decimal('gananciaDiariaKg', 'Ganancia diaria (kg)')],
    ...[decimal('porcentajeDeLaMetaDePeso', '% de la meta de peso'), fecha('llegaAMeta', 'Llegaría a la meta el')],
  ],
  filas: (datos) => [
    ...datos.animales.map((a) => ({
      ...a,
      tipo: 'Animal',
      arete: a.arete ?? a.animalId,
      categoria: legible(a.categoria),
      lote: a.loteNombre,
    })),
    ...datos.lotes.map((l) => ({
      ...{ tipo: 'Lote', arete: l.nombre, pesoFinalKg: l.avance.pesoPromedioKg },
      ...{ gananciaDiariaKg: l.avance.gananciaDiariaKg, porcentajeDeLaMetaDePeso: l.avance.porcentajeDeLaMetaDePeso },
      llegaAMeta: l.avance.proyeccion?.fecha ?? null,
    })),
  ],
};

const indicadores: ExcelDeReporte<IndicadoresReproductivosDto> = {
  nombre: 'Indicadores reproductivos',
  archivo: 'indicadores-reproductivos',
  columnas: [
    ...[texto('especie', 'Especie'), entero('vientres', 'Vientres'), decimal('vientresPromedio', 'Vientres promedio')],
    ...[entero('partosConCriaViva', 'Partos con cría viva'), entero('abortos', 'Abortos')],
    ...[texto('rotuloDeNatalidad', 'Indicador'), decimal('natalidadPorcentaje', 'Natalidad (%)')],
    ...[decimal('intervaloEntrePartosDias', 'Intervalo entre partos (días)')],
    ...[entero('hembrasConIntervalo', 'Hembras con intervalo')],
    ...[decimal('diasAbiertos', 'Días abiertos'), entero('hembrasConDiasAbiertos', 'Hembras con días abiertos')],
    ...[decimal('serviciosPorConcepcion', 'Servicios por concepción')],
    ...[entero('hembrasConServiciosPorConcepcion', 'Hembras con servicios por concepción')],
    ...[decimal('edadAlPrimerPartoMeses', 'Edad al primer parto (meses)')],
    ...[entero('hembrasConEdadAlPrimerParto', 'Hembras con edad al primer parto')],
  ],
  filas: (datos) => [...datos.porEspecie, ...(datos.notaDeNatalidad ? [{ especie: datos.notaDeNatalidad }] : [])],
};

const leche: ExcelDeReporte<BalanceDeLeche> = {
  nombre: 'Balance de leche',
  archivo: 'balance-de-leche',
  columnas: [
    ...[texto('mes', 'Mes'), texto('especie', 'Especie'), decimal('producida', 'Producida (L)')],
    ...[decimal('entregada', 'Entregada (L)'), decimal('aTerneros', 'A terneros (L)')],
    ...[decimal('consumoInterno', 'Consumo interno (L)'), decimal('descartada', 'Descartada (L)')],
    ...[decimal('merma', 'Merma (L)'), decimal('mermaPorcentaje', 'Merma (%)')],
  ],
  filas: (datos) => datos.resumen,
};

type LineaDeKardex = { fecha: string; clase: string; detalle: string };

const delaCompra = ({ compra }: KardexDelAnimalDto): LineaDeKardex[] =>
  compra
    ? [
        {
          fecha: compra.compra.fecha,
          clase: 'Compra',
          detalle: `${compra.compra.numero}/${compra.compra.anioDeNumero} a ${compra.compra.proveedor}: ${compra.lineas.length} línea(s) del libro, ${compra.documentos.length} documento(s)`,
        },
      ]
    : [];

const delAnimal = (datos: KardexDelAnimalDto): LineaDeKardex[] => [
  { fecha: datos.ficha.fechaDeAlta, clase: 'Alta', detalle: legible(datos.ficha.origen) },
  ...delaCompra(datos),
  ...datos.ficha.categorias.map((c) => ({
    ...{ fecha: c.desde, clase: 'Categoría', detalle: `${legible(c.categoria)} (${legible(c.proposito)})` },
  })),
  ...datos.ficha.ubicaciones.map((u) => ({
    fecha: u.desde,
    clase: 'Ubicación',
    detalle: `${u.localidadNombre} ${u.parcelaNombre ?? ''}`.trim(),
  })),
  ...datos.ficha.propiedades.map((p) => ({ fecha: p.desde, clase: 'Propiedad', detalle: legible(p.propiedad) })),
  ...datos.pesajes.map((p) => ({ fecha: p.fecha, clase: 'Pesaje', detalle: `${p.pesoKg} kg` })),
  ...datos.sanidad.map((s) => ({ fecha: s.fecha, clase: 'Sanidad', detalle: s.productoNombre })),
];

const delaHembra = ({ reproduccion, bajas }: KardexDelAnimalDto): LineaDeKardex[] => [
  ...reproduccion.servicios.map((s) => ({ fecha: s.fecha, clase: 'Servicio', detalle: legible(s.tipo) })),
  ...reproduccion.diagnosticos.map((d) => ({ fecha: d.fecha, clase: 'Diagnóstico', detalle: legible(d.resultado) })),
  ...reproduccion.partos.map((p) => ({ fecha: p.fecha, clase: 'Parto', detalle: legible(p.tipo) })),
  ...bajas.map((b) => ({ fecha: b.fecha, clase: 'Baja', detalle: `${legible(b.tipo)} (${legible(b.soporte)})` })),
];

const kardex: ExcelDeReporte<KardexDelAnimalDto> = {
  nombre: 'Kárdex del animal',
  archivo: 'kardex-del-animal',
  columnas: [fecha('fecha', 'Fecha'), texto('clase', 'Clase'), texto('detalle', 'Detalle')],
  filas: (datos) => [...delAnimal(datos), ...delaHembra(datos)].sort((a, b) => a.fecha.localeCompare(b.fecha)),
};

export const excelDeOperacion = { bajas, compras, guias, retiros, ganancia, indicadores, leche, kardex };
