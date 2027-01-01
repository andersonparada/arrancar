/**
 * «Me llegó», lo que usan sus pantallas (ME-LLEGO, B5): las señales y devoluciones de cada entrada, lo que se escoge
 * para ligar y los dos reportes, con el caso 22 (10,000 recibidos: vendido, en la siembra y en bodega).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearParcelaSembrable,
  cuerpoDeCiclo,
  RUTA_DE_CICLOS,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { bien, EscenarioDeLigas } from './soporte/escenario-de-ligas.js';
import { anotar, cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const REPORTES = '/api/inventarios/reportes';
const entorno = usarEntornoApi();
let l: EscenarioDeLigas;

beforeAll(async () => {
  l = await EscenarioDeLigas.preparar(entorno, 'porfacturarreportes', ['parcelas', 'cultivos']);
});

async function siembraDe(): Promise<{ cicloId: string; rubroId: string }> {
  const { cuenta } = l.base;
  const propietario = l.propietario;
  const localidadId = await crearLocalidadDePrueba(propietario, 'SIE-1');
  const anual = { nombre: 'Maíz', clase: 'anual', diasDeCiclo: 120, activo: true };
  const cultivo = await bien(propietario.post('/api/cultivos/cultivos', anual));
  const siembras: EscenarioDeSiembras = {
    ...{ cuenta, localidadId, tipoId: await tipoDeParcelaDePrueba(propietario) },
    ...{ anualId: cultivo.id, permanenteId: cultivo.id },
  };
  const parcelaId = await crearParcelaSembrable(siembras, { codigo: 'MA-1', uso: 'cultivo_anual' });
  const ciclo = await bien(propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(siembras, parcelaId)));
  const rubro = await bien(propietario.post('/api/cultivos/rubros', { nombre: 'Abonos', orden: 1, activo: true }));
  return { cicloId: ciclo.id, rubroId: rubro.id };
}

const totalDe = (reporte: { filas: { esTotal: boolean; celdas: Record<string, unknown> }[] }) =>
  reporte.filas.filter((fila) => fila.esTotal).at(-1)!.celdas;

describe('los reportes de lo que no tiene factura', () => {
  it('parten lo recibido entre vendido, en la siembra y en bodega (caso 22) y lo que se debe', async () => {
    const { cicloId, rubroId } = await siembraDe();
    const e = await l.proveedor();
    const referencias = l.base.referencias;
    const articuloId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
    await bien(
      l.propietario.put(`/api/cultivos/datos-de-insumos/${articuloId}`, {
        ingredienteActivo: 'Urea',
        diasDeCarencia: 0,
        dosisPorHectarea: '2',
      }),
    );
    await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }]);
    await bien(
      salida(l.propietario, l.base, { bodegaId: e.bodegaId, fecha: HOY, renglones: [{ articuloId, cantidad: '12' }] }),
    );
    const aplicacion = {
      cicloId,
      rubroId,
      fecha: HOY,
      bodegaId: e.bodegaId,
      renglones: [{ articuloId, cantidad: '18' }],
    };
    await bien(l.propietario.post('/api/cultivos/aplicaciones', aplicacion));
    await anotar(e, [{ articuloId: await l.articulo(), cantidad: '3' }]);

    const consumido = await bien(l.propietario.get(`${REPORTES}/consumido-sin-factura?anio=${HOY.slice(0, 4)}`));
    const recibido = await bien(l.propietario.get(`${REPORTES}/recibido-sin-factura?corte=${HOY}`));

    expect(totalDe(consumido)).toMatchObject({ consumido: '3000.00', enProceso: '4500.00', enBodega: '2500.00' });
    expect(consumido.filas[0].celdas).toMatchObject({ cantidadConsumida: '12.0000', cantidadEnProceso: '18.0000' });
    expect(totalDe(recibido)).toMatchObject({ monto: '10000.00' });
    expect(recibido.filas.map((f: any) => f.celdas.nota)).toContain('Falta el precio: no ha entrado a la bodega');
  });

  it('sin Libro de compras no existen', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'reportessinlibro',
      usuario: 'reportessinlibro',
      modulos: ['terceros', 'inventarios'],
    });

    const respuesta = await cuenta.propietario.get(`${REPORTES}/recibido-sin-factura?corte=${HOY}`);

    expect(respuesta.cuerpo.error.codigo).toBe('requiere_libro_de_compras');
  });
});

describe('lo que enseñan las pantallas', () => {
  it('cada entrada dice sus devoluciones, cuándo se anotó y si quien la anotó también la ligó', async () => {
    const { e, entrada, movimientoId } = await l.entrada();
    await bien(
      l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/devoluciones`, cuerpoDeDevolucion(movimientoId, '5')),
    );
    const antes = await l.detalle(entrada.id);
    const factura = await l.factura(e, ['9800.00']);
    const paraLigar = await bien(
      l.propietario.get(`${RUTA_POR_FACTURAR}/para-ligar?documentoDeCompraId=${factura.documentoId}`),
    );

    expect(antes).toMatchObject({ anotadaEl: HOY, fotoRepetida: false, mismaPersona: false });
    expect(antes.devoluciones).toMatchObject([{ motivo: 'Llegó roto', seLaLlevo: 'El piloto' }]);
    expect(paraLigar.entradas.map((x: { id: string }) => x.id)).toEqual([entrada.id]);
  });
});
