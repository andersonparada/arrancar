import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Inventario, LineaDeInventario, PropuestaDeInventario } from '../../servicios/inventarios.api';
import {
  cierreVacio,
  erroresDeApertura,
  faltaConfirmarPendientes,
  inventarioVacio,
  textosDeListaVacia,
  tituloDeInventario,
} from './edicion-de-inventario';
import {
  avisoDeCantidadDeMas,
  conResultadoDelConteo,
  datosDeConteo,
  datosDeLecturaSinLinea,
  describirLoAnotado,
  errorDeCantidadEncontrada,
  filtrarLineas,
  interpretarLectura,
  lineaDeLaEntrada,
  lineaDeLaLectura,
  lineaParecida,
  porcentajeContado,
} from './lineas-de-inventario';
import {
  avisosSinRepetir,
  bajasPropuestas,
  datosDeBajaPorFaltante,
  erroresDeFaltantes,
  faltantesVacios,
  mensajeDeFaltantes,
  trasladosPorDestino,
} from './propuestas-de-inventario';

const ID_A = '0a1b2c3d-1111-4222-8333-444455556666';
const ID_B = '0a1b2c3d-1111-4222-8333-444455557777';

const linea = (extra: Partial<LineaDeInventario> = {}): LineaDeInventario => ({
  activoId: ID_A,
  codigo: 'AF-0001',
  descripcion: 'Tractor John Deere',
  resultado: 'pendiente',
  localidadEncontradaId: null,
  localidadEncontradaNombre: null,
  estadoFisico: null,
  observacion: null,
  contadoEn: null,
  leidoPorQr: false,
  cantidadEsperada: 1,
  cantidadEncontrada: null,
  ...extra,
});

const conteo = { esperados: 2, pendientes: 1, encontrados: 1, noEncontrados: 0, enOtraUbicacion: 0, sobrantes: 0 };

const inventario = (lineas: LineaDeInventario[], propuestas: PropuestaDeInventario[] = []): Inventario => ({
  id: 'i1',
  numero: 3,
  anioDeNumero: 2027,
  localidadId: null,
  localidadNombre: null,
  fechaDeInicio: '2027-03-01',
  estado: 'en_curso',
  participantes: 'Ana',
  observaciones: null,
  cerradoEn: null,
  anuladoEn: null,
  motivoDeAnulacion: null,
  conteo,
  lineas,
  sobrantes: [],
  propuestas,
});

beforeEach(() => setActivePinia(createPinia()));

describe('interpretar lo que se lee', () => {
  it('el QR trae la URL de la ficha: de ahí sale el id', () => {
    const lectura = interpretarLectura(`https://arrancar.example/activos-fijos/activos/${ID_A.toUpperCase()}?x=1`);
    expect(lectura).toMatchObject({ activoId: ID_A, porQr: true });
  });

  it('un id suelto también es un activo; un código no', () => {
    expect(interpretarLectura(ID_B)).toMatchObject({ activoId: ID_B, porQr: true });
    expect(interpretarLectura(' AF-0007 ')).toEqual({ codigo: 'AF-0007', porQr: false });
  });

  it('una URL de otra ruta no se toma por un activo', () => {
    expect(interpretarLectura(`https://x.test/otra/${ID_A}`).activoId).toBeUndefined();
  });

  it('busca la línea por id o por código exacto, sin importar mayúsculas', () => {
    const lineas = [linea(), linea({ activoId: ID_B, codigo: 'AF-0002', descripcion: 'Silla' })];
    expect(lineaDeLaLectura(lineas, interpretarLectura(ID_B))?.codigo).toBe('AF-0002');
    expect(lineaDeLaLectura(lineas, interpretarLectura('af-0001'))?.activoId).toBe(ID_A);
    expect(lineaDeLaLectura(lineas, interpretarLectura('AF-9999'))).toBeNull();
  });

  it('con Enter solo el código exacto o el id se anota de una vez', () => {
    const lineas = [linea({ codigo: 'AF-120' }), linea({ activoId: ID_B, codigo: 'AF-0002', descripcion: 'Silla' })];
    expect(lineaDeLaEntrada(lineas, 'af-0002')?.codigo).toBe('AF-0002');
    expect(lineaDeLaEntrada(lineas, 'AF-12')).toBeNull();
    expect(lineaDeLaEntrada(lineas, 'silla')).toBeNull();
  });

  it('lo parecido solo se propone si es una sola línea y no es un código exacto', () => {
    const lineas = [linea({ codigo: 'AF-120' }), linea({ activoId: ID_B, codigo: 'AF-0002', descripcion: 'Silla' })];
    expect(lineaParecida(lineas, 'silla')?.codigo).toBe('AF-0002');
    expect(lineaParecida(lineas, 'AF-12')?.codigo).toBe('AF-120');
    expect(lineaParecida(lineas, 'AF-0002')).toBeNull();
    expect(lineaParecida(lineas, 'AF-')).toBeNull();
  });
});

describe('las líneas de la pantalla', () => {
  const lineas = [
    linea({ codigo: 'AF-0010', resultado: 'encontrado' }),
    linea({ activoId: ID_B, codigo: 'AF-0002', descripcion: 'Camión grúa' }),
  ];

  it('separa pendientes y contadas, ordenadas por código', () => {
    expect(filtrarLineas(lineas, 'pendientes', '').map((l) => l.codigo)).toEqual(['AF-0002']);
    expect(filtrarLineas(lineas, 'contadas', '').map((l) => l.codigo)).toEqual(['AF-0010']);
    expect(filtrarLineas(lineas, 'todas', '').map((l) => l.codigo)).toEqual(['AF-0002', 'AF-0010']);
  });

  it('busca sin acentos en código y descripción', () => {
    expect(filtrarLineas(lineas, 'todas', 'camion').map((l) => l.codigo)).toEqual(['AF-0002']);
  });

  it('el avance se calcula con los pendientes', () => {
    expect(porcentajeContado(conteo)).toBe(50);
    expect(porcentajeContado({ ...conteo, esperados: 0, pendientes: 0 })).toBe(100);
  });
});

describe('la cantidad encontrada de un grupo', () => {
  it('pide un entero de 1 en adelante y dice cómo corregir', () => {
    expect(errorDeCantidadEncontrada('')).toContain('Escriba cuántas unidades');
    expect(errorDeCantidadEncontrada('0')).toContain('No lo encontré');
    expect(errorDeCantidadEncontrada('2.5')).toBeDefined();
    expect(errorDeCantidadEncontrada(48)).toBeUndefined();
  });

  it('avisa si hay más de las esperadas, sin impedirlo', () => {
    const grupo = linea({ cantidadEsperada: 50 });
    expect(avisoDeCantidadDeMas(grupo, '52')).toContain('2 de más');
    expect(avisoDeCantidadDeMas(grupo, '50')).toBe('');
  });

  it('una pieza no manda cantidad; un grupo sí; la localidad solo si está en otra', () => {
    const escrito = { resultado: 'encontrado', cantidad: '48', localidadId: 'l1', leidoPorQr: true } as const;
    expect(datosDeConteo(linea(), escrito)).toMatchObject({ cantidadEncontrada: null, localidadEncontradaId: null });
    expect(datosDeConteo(linea({ cantidadEsperada: 50 }), escrito)).toMatchObject({ cantidadEncontrada: 48 });
    const otra = datosDeConteo(linea({ cantidadEsperada: 50 }), { ...escrito, resultado: 'en_otra_ubicacion' });
    expect(otra).toMatchObject({ cantidadEncontrada: null, localidadEncontradaId: 'l1' });
  });

  it('lo que no es de la lista se manda por id o por código', () => {
    expect(datosDeLecturaSinLinea(interpretarLectura(ID_A))).toEqual({ activoId: ID_A, leidoPorQr: true });
    expect(datosDeLecturaSinLinea(interpretarLectura('ZZ'))).toEqual({ codigo: 'ZZ', leidoPorQr: false });
  });

  it('describe lo anotado', () => {
    expect(describirLoAnotado(linea({ resultado: 'encontrado' }))).toContain('encontrado.');
    const grupo = linea({ resultado: 'encontrado', cantidadEsperada: 50, cantidadEncontrada: 48 });
    expect(describirLoAnotado(grupo)).toContain('encontradas 48 de 50');
  });
});

describe('el inventario con lo que devuelve el servidor', () => {
  it('reemplaza la línea contada y deja el conteo al día', () => {
    const antes = inventario([linea(), linea({ activoId: ID_B, codigo: 'AF-2' })]);
    const contada = linea({ resultado: 'encontrado' });
    const despues = conResultadoDelConteo(antes, {
      tipo: 'linea',
      linea: contada,
      conteo: { ...conteo, pendientes: 0 },
    });
    expect(despues.lineas[0]?.resultado).toBe('encontrado');
    expect(despues.lineas[1]?.resultado).toBe('pendiente');
    expect(despues.conteo.pendientes).toBe(0);
  });

  it('suma el sobrante', () => {
    const sobrante = { id: 's1', descripcion: 'Silla', codigoLeido: 'X', regularizadoConActivoId: null };
    const despues = conResultadoDelConteo(inventario([]), { tipo: 'sobrante', sobrante, aviso: 'a', conteo });
    expect(despues.sobrantes).toEqual([sobrante]);
  });
});

describe('abrir y cerrar', () => {
  it('sin participantes no se abre', () => {
    expect(erroresDeApertura(inventarioVacio()).participantes).toContain('Escriba quiénes');
    expect(erroresDeApertura({ ...inventarioVacio(), participantes: 'Ana' })).toEqual({});
  });

  it('con pendientes el cierre exige confirmar', () => {
    expect(faltaConfirmarPendientes(cierreVacio(), conteo).confirmarPendientes).toContain('1 activos sin contar');
    expect(faltaConfirmarPendientes({ ...cierreVacio(), confirmarPendientes: true }, conteo)).toEqual({});
    expect(faltaConfirmarPendientes(cierreVacio(), { ...conteo, pendientes: 0 })).toEqual({});
  });

  it('el título lleva el año y el correlativo', () => {
    expect(tituloDeInventario({ numero: 3, anioDeNumero: 2027 })).toBe('Inventario 2027-0003');
  });

  it('la lista vacía dice qué significa', () => {
    const base = { busqueda: '', vista: 'pendientes', enCurso: true } as const;
    expect(textosDeListaVacia(base).descripcion).toContain('cerrar');
    expect(textosDeListaVacia({ ...base, busqueda: 'x' }).titulo).toContain('coincide');
  });
});

describe('lo que propone el inventario cerrado', () => {
  const baja = {
    tipo: 'baja',
    activoId: ID_A,
    codigo: 'AF-1',
    descripcion: 'Silla',
    cantidad: 2,
    divide: true,
  } as const;
  const entera = { ...baja, activoId: ID_B, codigo: 'AF-2', cantidad: 1, divide: false } as const;
  const traslado = {
    tipo: 'traslado',
    activoId: 'a3',
    codigo: 'AF-3',
    descripcion: 'Mesa',
    localidadDestinoId: 'l1',
  } as const;

  it('separa las bajas y agrupa los traslados por destino', () => {
    expect(bajasPropuestas([baja, traslado])).toEqual([baja]);
    const grupos = trasladosPorDestino([traslado, { ...traslado, activoId: 'a4' }, baja]);
    expect(grupos.get('l1')).toHaveLength(2);
    expect(grupos.size).toBe(1);
  });

  it('la baja manda la cantidad solo si divide el grupo, ligada al inventario', () => {
    const edicion = { ...faltantesVacios(), fecha: '2027-03-05', descripcion: ' Faltó ', autorizadaPor: ' Luis ' };
    const contexto = { inventarioId: 'i1', edicion };
    expect(datosDeBajaPorFaltante(baja, contexto)).toMatchObject({
      cantidad: 2,
      inventarioId: 'i1',
      causa: 'faltante_de_inventario',
      descripcion: 'Faltó',
      autorizadaPor: 'Luis',
    });
    expect(datosDeBajaPorFaltante(entera, contexto)).not.toHaveProperty('cantidad');
  });

  it('pide fecha, qué pasó y quién autoriza', () => {
    expect(Object.keys(erroresDeFaltantes(faltantesVacios()))).toEqual(['fecha', 'descripcion', 'autorizadaPor']);
  });

  it('el resumen dice qué se divide', () => {
    const edicion = { ...faltantesVacios(), fecha: '2027-03-05' };
    expect(mensajeDeFaltantes([baja, entera], edicion)).toContain('2 piezas de AF-1, AF-2');
    expect(mensajeDeFaltantes([baja, entera], edicion)).toContain('activo nuevo');
    expect(mensajeDeFaltantes([entera], edicion)).not.toContain('activo nuevo');
  });
});

describe('los avisos de las bajas por faltante', () => {
  const iva = { codigo: 'faltante_con_iva', mensaje: 'Genera débito de IVA.' };
  const dueno = { codigo: 'posible_responsabilidad_ante_el_dueno', mensaje: 'Del dueño.' };

  it('se juntan sin repetir los de igual código', () => {
    expect(avisosSinRepetir([{ avisos: [iva] }, { avisos: [iva, dueno] }, { avisos: [] }])).toEqual([iva, dueno]);
  });

  it('la confirmación advierte del débito de IVA antes de mandar', () => {
    const texto = mensajeDeFaltantes([], { ...faltantesVacios(), fecha: '2027-03-05' });
    expect(texto).toContain('débito de IVA');
  });
});
