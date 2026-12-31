import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { crearLectorDeFilas } from '../../../../core/intercambio/contexto.js';
import { xlsDePrueba } from '../../../../core/intercambio/infraestructura/lectura/xls/xls-de-prueba.js';
import {
  ConfiguracionDeImportacionEnMemoria,
  ConsultasParaImportarEnMemoria,
  RepositorioDeDteEmitidosEnMemoria,
  RepositorioDeLotesEnMemoria,
  RepositorioParaImportarEnMemoria,
} from '../../../pruebas/dobles-de-la-bandeja.soporte.js';
import { DatosDeLaEmpresaEnMemoria } from '../../../pruebas/vecinos-de-ventas-en-memoria.soporte.js';
import { ImportarDteEmitidos } from './importar-dte-emitidos.js';

const operador = operadorDePrueba();
const CLIENTE = '44444444-4444-4444-8444-444444444444';

let filas: RepositorioDeDteEmitidosEnMemoria;
let auditoria: AuditoriaEnMemoria;

beforeEach(() => {
  filas = new RepositorioDeDteEmitidosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
});

describe('ImportarDteEmitidos', () => {
  const ENCABEZADOS = [
    'Fecha de emisión',
    'Número de Autorización',
    'Tipo de DTE (nombre)',
    'Serie',
    'Número del DTE',
    'NIT del emisor',
    'ID del receptor',
    'Nombre completo del receptor',
    'Moneda',
    'Gran Total (Moneda Original)',
    'IVA (monto de este impuesto)',
    'Marca de anulado',
  ];
  const UUID = (n: number) => `${String(n).padStart(8, '0')}-aaaa-4bbb-8ccc-dddddddddddd`;
  const fila = (n: number, cambios: Record<string, string> = {}) => {
    const valores: Record<string, string> = {
      'Fecha de emisión': '2026-03-10',
      'Número de Autorización': UUID(n),
      'Tipo de DTE (nombre)': 'FACT',
      Serie: 'A',
      'Número del DTE': String(n),
      'NIT del emisor': '12345679',
      'ID del receptor': '576937K',
      'Nombre completo del receptor': 'Distribuidora Quiroa',
      Moneda: 'GTQ',
      'Gran Total (Moneda Original)': '112.00',
      'IVA (monto de este impuesto)': '12.00',
      'Marca de anulado': 'No',
      ...cambios,
    };
    return ENCABEZADOS.map((titulo) => valores[titulo] ?? '');
  };
  const archivo = (...cuerpo: string[][]) => xlsDePrueba([['Consulta de DTE emitidos'], ENCABEZADOS, ...cuerpo]);

  let lotes: RepositorioDeLotesEnMemoria;
  let consultas: ConsultasParaImportarEnMemoria;
  let empresa: DatosDeLaEmpresaEnMemoria;
  let sustituidas: Map<string, string>;
  const importar = (contenido: Buffer) =>
    new ImportarDteEmitidos({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      lector: crearLectorDeFilas(),
      configuracion: new ConfiguracionDeImportacionEnMemoria(),
      datosDeLaEmpresa: empresa,
      reloj: new RelojFijo('2026-04-20'),
      lotes,
      carga: new RepositorioParaImportarEnMemoria(filas),
      consultas,
      sustituidas: { entre: async () => sustituidas },
      auditoria,
    }).ejecutar(operador, { archivo: contenido, nombreDelArchivo: 'emitidos.xls' });
  const guardada = (n: number) =>
    [...filas.filas.values()].find((f) => f.instantanea().autorizacionFel === UUID(n))!.instantanea();

  beforeEach(() => {
    lotes = new RepositorioDeLotesEnMemoria();
    consultas = new ConsultasParaImportarEnMemoria();
    sustituidas = new Map();
    empresa = new DatosDeLaEmpresaEnMemoria();
  });

  it('crea las filas pendientes con el cliente por NIT y guarda el resumen del lote sin el archivo', async () => {
    consultas.clientes.set('576937K', { id: CLIENTE, activo: true });

    const { lote, avisos } = await importar(
      archivo(fila(1), fila(2, { 'ID del receptor': 'CF' }), fila(3, { 'NIT del emisor': '1K' })),
    );

    expect(lote).toMatchObject({ filasLeidas: 3, filasNuevas: 2, filasRechazadas: 1, emisionDesde: '2026-03-10' });
    expect(lote.rechazos[0]).toMatchObject({ fila: 5, motivo: 'nit_emisor_distinto' });
    expect(avisos).toEqual([]);
    expect(guardada(1)).toMatchObject({ estado: 'pendiente', clienteId: CLIENTE, total: '112.00' });
    expect(guardada(2)).toMatchObject({ estado: 'pendiente', clienteId: null, tipoDeIdentificacion: 'cf' });
    expect(lotes.lotes).toHaveLength(1);
  });

  it('deja registrada la fila que el libro ya tiene y bloquea compras, lo de otra empresa y lo anterior al inicio', async () => {
    empresa.datos.fechaDeInicio = '2026-03-01';
    consultas.documentos.set(UUID(1), 'doc-1');
    consultas.fuera.add(UUID(3));

    const { avisos } = await importar(
      archivo(
        fila(1),
        fila(2, { 'Tipo de DTE (nombre)': 'FESP' }),
        fila(3),
        fila(4, { 'Fecha de emisión': '2026-02-20' }),
      ),
    );

    expect(guardada(1)).toMatchObject({ estado: 'registrado', documentoId: 'doc-1' });
    expect(guardada(2)).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' });
    expect(guardada(3)).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'registrado_en_otra_empresa' });
    expect(guardada(4)).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'anterior_a_la_fecha_de_inicio' });
    expect(avisos).toEqual([expect.stringContaining('3 DTE quedaron bloqueados')]);
  });

  it('al subir otra vez el archivo con un DTE anulado en la SAT lo actualiza, lo audita y avisa de lo registrado', async () => {
    consultas.documentos.set(UUID(1), 'doc-1');
    await importar(archivo(fila(1), fila(2)));

    const { lote, avisos } = await importar(
      archivo(fila(1, { 'Marca de anulado': 'Sí' }), fila(2, { 'Marca de anulado': 'Sí' }), fila(3)),
    );

    expect(lote).toMatchObject({ filasNuevas: 1, filasActualizadas: 2, anuladasEnLaSat: 2 });
    expect(guardada(1)).toMatchObject({ estado: 'registrado', estadoSat: 'anulado', anuladoEnLaSatEl: '2026-04-20' });
    expect(guardada(2)).toMatchObject({ estado: 'pendiente', estadoSat: 'anulado' });
    expect(avisos).toEqual([expect.stringContaining('1 DTE ya registrado(s) aquí se anularon en la SAT')]);
    expect(auditoria.acciones()).toEqual([
      'libro-de-ventas.dte-emitidos:corregir',
      'libro-de-ventas.dte-emitidos:corregir',
    ]);
  });

  it('el mismo archivo dos veces avisa que ya se había subido y no cambia nada', async () => {
    const contenido = archivo(fila(1));
    await importar(contenido);

    const { lote, avisos } = await importar(contenido);

    expect(lote).toMatchObject({ filasNuevas: 0, filasSinCambio: 1 });
    expect(avisos).toEqual(['Este mismo archivo ya se había subido antes.']);
    expect(filas.filas.size).toBe(1);
  });

  it('una empresa sin NIT no importa', async () => {
    empresa.datos.nit = null;

    await expect(importar(archivo(fila(1)))).rejects.toThrow('NIT');
  });
});
