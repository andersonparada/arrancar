/** VCJ-6, punto 12: al asignar cajas se avisa a quién le falta la bodega de la que su caja descarga. */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  darAccesoALaBodega,
  prepararDescarga,
  quitarAccesoALaBodega,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { CAJAS, P } from './ventas-y-cobros.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

describe('el aviso de quien tiene la caja y no su bodega', () => {
  let d: EscenarioConDescarga;
  let bodega: string;

  const avisos = async (usuarioId: string, quien = d.cuenta.propietario) =>
    (await quien.get(`${CAJAS}/accesos/${usuarioId}/avisos`)).cuerpo as { mensaje: string }[];

  const aviso = (nombre: string) => ({
    codigo: 'usuario_sin_bodega_de_la_caja',
    cajaId: d.cajaId,
    mensaje: expect.stringContaining(`Tiene la caja «Caja uno» pero no la bodega ${nombre}:`),
  });

  beforeAll(async () => {
    d = await prepararDescarga(entorno, 'AvisoDeBodega');
    const [fila] = await comoPropietario<{ nombre: string }>('select nombre from inventarios.bodegas where id = $1', [
      d.bodegaId,
    ]);
    bodega = fila!.nombre;
  });

  it('sale con la caja y la bodega, y deja de salir al asignarla', async () => {
    const asignador = await crearUsuarioConPermisos(entorno, d.cuenta, {
      ...{ nombres: 'Aura', apellidos: 'Asignadora' },
      permisos: [`${P}.cajas.asignar`],
    });
    await quitarAccesoALaBodega(d);

    const delPropietario = await avisos(d.vendedorId);
    const deQuienNoLaVe = await avisos(d.vendedorId, asignador);
    await darAccesoALaBodega(d);

    expect(delPropietario).toEqual([aviso(`«${bodega}»`)]);
    expect(deQuienNoLaVe).toEqual([aviso('de la que descarga')]);
    expect(await avisos(d.vendedorId)).toEqual([]);
  });

  it('quien ve todas las bodegas no lo necesita', async () => {
    const todas = await crearUsuarioConPermisos(entorno, d.cuenta, {
      ...{ nombres: 'Vicente', apellidos: 'Bodeguero' },
      permisos: [`${P}.ventas.crear`, 'inventarios.bodegas.ver-todas'],
    });
    const id = (await todas.get('/api/sesion')).cuerpo.usuario.id as string;
    const asignada = await d.cuenta.propietario.put(`${CAJAS}/accesos/${id}`, { cajaIds: [d.cajaId] });

    expect(asignada.estado).toBeLessThan(300);
    expect(await avisos(id)).toEqual([]);
  });
});
