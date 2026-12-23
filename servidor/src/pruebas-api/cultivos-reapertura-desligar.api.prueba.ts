/**
 * CU-CT-c (revisión, H-4 y caso 5 de §17): desligar el activo de una plantación devuelve a su ciclo de formación lo que
 * llegó con él cerrado, aunque quien lo hace no vea la bodega de donde salieron los insumos. Por la API no se puede ligar
 * una formación con costo, así que la ligadura se arma en la base; el recálculo y la desligadura van por la API.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearPlantacion, crearRubro, fijarInicio } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { cargarSaldo as cargarActivo } from './soporte/escenario-de-saldos-de-activos.js';
import { crearOperadorDeFinca } from './soporte/operador-sin-bodega.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let operador: ClienteApi;
const anunciados: Array<{ nombre: string; [dato: string]: unknown }> = [];

beforeAll(async () => {
  busEventos.suscribir('cultivos.insumos_recalculados', (datos) => {
    anunciados.push({ nombre: 'cultivos.insumos_recalculados', ...datos });
  });
  e = await armarEscenarioDeSiembras(entorno, 'desligarsinbodega', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  await fijarInicio(e, '2026-01-01');
  operador = await crearOperadorDeFinca(
    entorno,
    { cuenta: e.cuenta, localidadId: e.localidadId, bodegaIds: [] },
    {
      ...{ nombres: 'Encargado', apellidos: 'Delacarga' },
      permisos: ['cultivos.plantaciones.ver', 'cultivos.plantaciones.iniciar-produccion', 'cultivos.costos.ver'],
    },
  );
});

/** Una formación con Q20.00 aplicados, ligada a un activo de la carga inicial y con su ciclo cerrado. */
async function ligadaConCosto() {
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const articuloId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const comprar = async (fecha: string, costoTotal: string) => {
    const compra = await entrada(propietario, {
      ...{ bodegaId, fecha },
      renglones: [{ articuloId, cantidad: '100', costoTotal }],
    });
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
  };
  await comprar('2026-03-01', '200.00');
  const plantacion = await crearPlantacion(e);
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId: plantacion.cicloId, fecha: '2026-05-10', bodegaId, rubroId: await crearRubro(e) },
    renglones: [{ articuloId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const activo = await cargarActivo(e.cuenta, await claseDe(e.cuenta, 'Vehículos'), { descripcion: 'Cafetal' });
  await comoPropietario(
    `update cultivos.plantaciones set estado = 'en_produccion', activo_fijo_id = $2,
       fecha_de_inicio_de_produccion = '2026-06-01' where id = $1`,
    [plantacion.id, activo.activoId],
  );
  await comoPropietario(`update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-06-01' where id = $1`, [
    plantacion.cicloId,
  ]);
  return { ...plantacion, comprar };
}

describe('desligar el activo de una plantación con un recálculo pendiente', () => {
  it('lo devuelve al ciclo, lo anuncia y lo deja en la auditoría', async () => {
    const { id, cicloId, comprar } = await ligadaConCosto();
    await comprar('2026-04-01', '400.00');
    anunciados.length = 0;

    const respuesta = await operador.post(`${RUTA_DE_PLANTACIONES}/${id}/desligar-activo`, { motivo: 'No era ese' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const costos = await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    expect(costos.cuerpo.costoReal).toBe('30.00');
    expect(anunciados).toHaveLength(1);
    const [fila] = await comoPropietario<{ devuelta: { recalculos: unknown[] }; variacion: string }>(
      `select anterior->'variacionDevuelta' as devuelta,
         (select sum(case tratamiento when 'a_variacion' then diferencia else -diferencia end)::text
            from cultivos.recalculos_de_insumos where empresa_id = a.empresa_id) as variacion
         from core.auditoria a where registro_id = $1 and accion = 'corregir'`,
      [id],
    );
    expect(fila!.devuelta.recalculos).toMatchObject([{ montoCentavos: 1_000, cicloId }]);
    expect(Number(fila!.variacion)).toBe(0);
  });
});
