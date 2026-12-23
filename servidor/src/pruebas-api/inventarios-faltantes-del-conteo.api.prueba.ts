/** El soporte mientras el ajuste espera, y la causa y el acta de un faltante de inventario físico (INV-SF I). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  aprobarAjuste,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { prepararKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAjustesApi;

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;

async function registrado() {
  const respuesta = await registrarAjuste(a.e.cuenta.propietario, {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: a.e.articuloId, cantidad: '-1' }],
  });
  return { ajusteId: respuesta.cuerpo.id as string, lineaId: respuesta.cuerpo.lineas[0].id as string };
}

/** El ajuste se marca como nacido de un inventario físico, que es lo que la ruta de la causa exige. */
async function comoDeConteo(ajusteId: string): Promise<void> {
  const [conteo] = await comoPropietario<{ id: string }>(
    `insert into inventarios.conteos (empresa_id, numero, fecha, bodega_id, estado, congelado_en, bloquea_la_bodega)
     values ($1, 9000 + floor(random() * 900)::int, '2026-03-05', $2, 'en_curso', now(), false) returning id`,
    [a.e.cuenta.empresaId, a.e.bodegaId],
  );
  await comoPropietario(`update inventarios.ajustes set origen = 'conteo', conteo_id = $2 where id = $1`, [
    ajusteId,
    conteo!.id,
  ]);
}

const entradasDe = async (ajusteId: string) =>
  (
    await comoPropietario<{ operacion: string }>(
      `select anterior->>'operacion' as operacion from core.auditoria where registro_id = $1 and accion = 'corregir'`,
      [ajusteId],
    )
  ).map(({ operacion }) => operacion);

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'faltantesdelconteo');
});

describe('mientras el ajuste espera', () => {
  it('quien registra anota el número y la fecha sin rechazar el ajuste', async () => {
    const { ajusteId, lineaId } = await registrado();
    const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte`;

    const sinNumero = await a.soloRegistra.put(ruta, { soporteNumero: null, soporteFecha: '2026-03-04' });
    const anotado = await a.soloRegistra.put(ruta, { soporteNumero: 'A-9', soporteFecha: '2026-03-04' });

    expect(codigo(sinNumero)).toBe('fecha_de_soporte_no_valida');
    ok(anotado);
    expect(anotado.cuerpo.lineas[0]).toMatchObject({ soporteNumero: 'A-9', soporteFecha: '2026-03-04' });
    const borrado = await a.soloRegistra.put(ruta, { soporteNumero: '', soporteFecha: null });
    expect(borrado.cuerpo.lineas[0]).toMatchObject({ soporteNumero: null, soporteFecha: null });
    expect(await entradasDe(ajusteId)).toEqual(['soporte_por_aprobar', 'soporte_por_aprobar']);
    expect((await a.sinCostos.put(ruta, { soporteNumero: 'X', soporteFecha: null })).estado).toBe(403);
    expect((await a.sinAcceso.put(ruta, { soporteNumero: 'X', soporteFecha: null })).estado).toBe(404);
  });

  it('quien solo aprueba cambia la causa, adjunta el acta y aprueba sin marca', async () => {
    const { ajusteId, lineaId } = await registrado();
    await comoDeConteo(ajusteId);
    const subido = await a.aprobador.subirImagen('POST', `${AJUSTES}/${ajusteId}/soportes`, await crearImagenPng());
    ok(subido, 201);

    const corregido = await a.aprobador.put(`${AJUSTES}/${ajusteId}/lineas/${lineaId}`, {
      causa: 'robo_o_hurto',
      soporteNumero: 'D-7',
      soporteArchivoId: subido.cuerpo.archivoId,
      costoTotal: null,
    });
    ok(corregido);
    // Vaciar el número y la fecha en una línea que ya tenía los dos: se borran en el mismo cambio y queda el archivo.
    const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}`;
    const linea = { causa: 'robo_o_hurto', costoTotal: null };
    ok(await a.aprobador.put(ruta, { ...linea, soporteNumero: 'D-7', soporteFecha: '2026-03-04' }));
    const vaciado = await a.aprobador.put(ruta, { ...linea, soporteNumero: null, soporteFecha: null });
    ok(vaciado);
    expect(vaciado.cuerpo.lineas[0]).toMatchObject({ soporteNumero: null, soporteFecha: null, tieneArchivo: true });
    ok(await a.aprobador.put(ruta, { ...linea, soporteNumero: 'D-7' }));
    const aprobado = await aprobarAjuste(a.aprobador, ajusteId);

    ok(aprobado);
    expect(aprobado.cuerpo).toMatchObject({ faltantesConSoporte: 1, faltantesSinSoporte: 0, requiereFactura: false });
    expect(await entradasDe(ajusteId)).toContain('linea_de_conteo');
  });
});

describe('las rutas nuevas', () => {
  it('quien no ve la bodega y otra empresa reciben 404', async () => {
    const { ajusteId, lineaId } = await registrado();
    const sinBodega = await crearUsuarioConPermisos(entorno, a.e.cuenta, {
      nombres: 'Daniela',
      apellidos: 'Factura',
      permisos: ['ver', 'crear', 'aprobar', 'facturar'].map((accion) => `inventarios.ajustes.${accion}`),
    });
    const ajeno = await prepararKardex(entorno, 'conteoajeno');
    const ajuste = `${AJUSTES}/${ajusteId}`;
    const linea = `${ajuste}/lineas/${lineaId}`;

    for (const cliente of [sinBodega, ajeno.cuenta.propietario]) {
      const lineas = [lineaId];
      const respuestas = [
        await cliente.put(`${ajuste}/factura`, {
          lineas,
          serieFel: null,
          numeroFel: null,
          autorizacionFel: null,
          motivo: null,
        }),
        await cliente.put(`${ajuste}/sin-factura`, { lineas, motivo: 'Otro' }),
        await cliente.put(`${linea}/soporte`, { soporteNumero: 'X', soporteFecha: null }),
        await cliente.put(linea, { causa: 'robo_o_hurto', soporteNumero: null, costoTotal: null }),
        await cliente.post(`${linea}/corregir-soporte`, {
          soporteNumero: 'X',
          soporteFecha: null,
          soporteArchivoId: null,
          motivo: 'Otro',
        }),
        await cliente.post(`${linea}/dejar-sin-soporte`, { motivo: 'Otro', tambienLasQueLoComparten: false }),
      ];
      expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404, 404, 404, 404]);
    }
  });
});
