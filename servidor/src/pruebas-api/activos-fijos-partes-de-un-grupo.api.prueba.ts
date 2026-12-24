/**
 * Traslado y baja de una parte de un grupo (AFI-6): la división automática en la misma transacción, el reparto del costo
 * y de la depreciación, la boleta y el acta, la auditoría de la división, lo que se rechaza y el permiso de la acción.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones } from './soporte/escenario-de-activos.js';
import { baja, venta } from './soporte/escenario-de-bajas-de-activos.js';
import { ACTIVOS, auditoriaDe, DIVISIONES, ficha, grupoEnUso } from './soporte/escenario-de-divisiones.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const TRASLADOS = '/api/activos-fijos/traslados';
const BAJAS = '/api/activos-fijos/bajas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let claseId: string;
let ubicacion: { localidadId: string; departamentoId: string };

const traslado = (activoId: string, cantidad?: number, cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-10-05',
  localidadId: ubicacion.localidadId,
  departamentoId: ubicacion.departamentoId,
  responsable: 'Marta López',
  recibidoPor: 'Marta López',
  motivo: 'Entrega para su uso',
  renglones: [{ activoId, ...(cantidad === undefined ? {} : { cantidad }) }],
  ...cambios,
});

const bajaParcial = (activoId: string, cantidad: number) => baja(activoId, { cantidad, fecha: '2026-10-20' });

const divisionesDe = async (activoId: string): Promise<Array<Record<string, any>>> =>
  (await ficha(cuenta, activoId)).divisiones;

/** Como sale en los motivos: sin reinicio anual (año 0) va solo el número, nunca «0-0001». */
const numeroDe = ({ anioDeNumero, numero }: { anioDeNumero: number; numero: number }) =>
  `${anioDeNumero ? `${anioDeNumero}-` : ''}${String(numero).padStart(4, '0')}`;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Partes de grupo',
    usuario: 'propietariopartes',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
  });
  claseId = await claseDe(cuenta, 'Instalaciones y mobiliario');
  ubicacion = await crearUbicaciones(cuenta);
});

describe('trasladar 20 de 50 sillas', () => {
  it('divide el grupo, traslada solo el activo nuevo y deja la boleta, la división y su auditoría', async () => {
    const sillas = await grupoEnUso(cuenta, claseId, { cantidad: 50, monto: '15000.00' });

    const hecha = await cuenta.propietario.post(TRASLADOS, traslado(sillas, 20));

    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    const [renglon] = hecha.cuerpo.renglones as Array<{ activoId: string; cantidad: number }>;
    expect(renglon).toMatchObject({ cantidad: 20 });
    expect(renglon!.activoId).not.toBe(sillas);
    const origen = await ficha(cuenta, sillas);
    const nuevo = await ficha(cuenta, renglon!.activoId);
    expect(origen).toMatchObject({ cantidad: 30, costo: '9000.00', localidadId: null });
    expect(nuevo).toMatchObject({ cantidad: 20, costo: '6000.00', localidadId: ubicacion.localidadId });
    const [division] = await divisionesDe(sillas);
    expect(division).toMatchObject({ causa: 'traslado', cantidadSeparada: 20, activoNuevoId: renglon!.activoId });
    expect(division!.motivo).toMatch(new RegExp(` ${numeroDe(hecha.cuerpo)}$`));
    const [filaDeAuditoria] = await auditoriaDe(division!.id, 'ajustar');
    expect(filaDeAuditoria!.anterior).toMatchObject({ cantidad: 50, costo: '15000.00' });
  });

  it('con la cantidad entera traslada el grupo completo, sin dividir', async () => {
    const lote = await grupoEnUso(cuenta, claseId, { cantidad: 10, monto: '3000.00' });

    const hecha = await cuenta.propietario.post(TRASLADOS, traslado(lote, 10));

    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(hecha.cuerpo.renglones[0].activoId).toBe(lote);
    expect(await divisionesDe(lote)).toHaveLength(0);
  });

  it('una cantidad mayor a la del grupo se rechaza y no se divide nada', async () => {
    const lote = await grupoEnUso(cuenta, claseId, { cantidad: 10, monto: '3000.00' });

    const hecha = await cuenta.propietario.post(TRASLADOS, traslado(lote, 11));

    expect(hecha.estado).toBe(400);
    expect(hecha.cuerpo.error.codigo).toBe('traslado_invalido');
    expect(await divisionesDe(lote)).toHaveLength(0);
  });

  it('si la división no se puede (fecha anterior al uso) no queda ni la división ni el activo nuevo', async () => {
    const lote = await grupoEnUso(cuenta, claseId, { cantidad: 10, monto: '3000.00' });
    const antes = (await cuenta.propietario.get(ACTIVOS)).cuerpo as unknown[];

    const hecha = await cuenta.propietario.post(TRASLADOS, traslado(lote, 4, { fecha: '2026-09-05' }));

    expect(hecha.cuerpo.error.codigo).toBe('division_invalida');
    expect(await divisionesDe(lote)).toHaveLength(0);
    expect(((await cuenta.propietario.get(ACTIVOS)).cuerpo as unknown[]).length).toBe(antes.length);
  });

  it('quien solo puede trasladar traslada una parte, sin el permiso de dividir', async () => {
    const lote = await grupoEnUso(cuenta, claseId, { cantidad: 10, monto: '3000.00' });
    const crea = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo Traslada',
      apellidos: 'Partes',
      permisos: ['activos-fijos.traslados.crear'],
    });

    const hecha = await crea.post(TRASLADOS, traslado(lote, 4));
    const dividir = await crea.post(`${ACTIVOS}/${lote}/dividir`, { cantidad: 2, fecha: '2026-10-06', motivo: 'x' });

    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(201);
    expect(dividir.estado).toBe(403);
  });

  it('anular la boleta no anula la división, y con ese traslado en su rastro la división ya no se puede anular', async () => {
    const lote = await grupoEnUso(cuenta, claseId, { cantidad: 10, monto: '3000.00' });
    const hecha = await cuenta.propietario.post(TRASLADOS, traslado(lote, 4));
    const [division] = await divisionesDe(lote);

    const boleta = await cuenta.propietario.post(`${TRASLADOS}/${hecha.cuerpo.grupoId}/anular`, {
      motivo: 'Por error',
    });
    const anulada = await cuenta.propietario.post(`${DIVISIONES}/${division!.id}/anular`, { motivo: 'Por error' });

    expect(boleta.estado, JSON.stringify(boleta.cuerpo)).toBe(200);
    expect(anulada.cuerpo.error.codigo).toBe('division_con_movimientos_posteriores');
    expect((await ficha(cuenta, lote)).cantidad).toBe(6);
  });
});

describe('dar de baja 3 de 30 sillas', () => {
  it('divide el grupo y da de baja solo el activo nuevo con su parte del costo', async () => {
    const sillas = await grupoEnUso(cuenta, claseId, { cantidad: 30, monto: '9000.00' });

    const creada = await cuenta.propietario.post(BAJAS, bajaParcial(sillas, 3));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo.activo).toMatchObject({ cantidad: 3 });
    expect(creada.cuerpo.activo.id).not.toBe(sillas);
    expect(creada.cuerpo.costo).toBe('900.00');
    expect(await ficha(cuenta, sillas)).toMatchObject({ cantidad: 27, costo: '8100.00', estado: 'en_uso' });
    expect(await ficha(cuenta, creada.cuerpo.activo.id)).toMatchObject({ estado: 'dado_de_baja', cantidad: 3 });
    const [division] = await divisionesDe(sillas);
    expect(division).toMatchObject({ causa: 'baja', cantidadSeparada: 3 });
    expect(division!.motivo).toMatch(new RegExp(` ${numeroDe(creada.cuerpo)}$`));
  });

  it('una venta parcial sigue la misma regla', async () => {
    const sillas = await grupoEnUso(cuenta, claseId, { cantidad: 30, monto: '9000.00' });

    const vendida = await cuenta.propietario.post(BAJAS, venta(sillas, { cantidad: 5, fecha: '2026-10-20' }));

    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    expect(vendida.cuerpo.activo.cantidad).toBe(5);
    expect((await ficha(cuenta, sillas)).cantidad).toBe(25);
  });

  it('una cantidad mayor a la del grupo se rechaza y no se divide nada', async () => {
    const sillas = await grupoEnUso(cuenta, claseId, { cantidad: 30, monto: '9000.00' });

    const creada = await cuenta.propietario.post(BAJAS, bajaParcial(sillas, 31));

    expect(creada.estado).toBe(400);
    expect(creada.cuerpo.error.codigo).toBe('baja_invalida');
    expect(await divisionesDe(sillas)).toHaveLength(0);
  });
});
