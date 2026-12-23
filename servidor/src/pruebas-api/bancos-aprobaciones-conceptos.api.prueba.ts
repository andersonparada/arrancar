/**
 * AB-2: qué conceptos piden aprobación y quién lo decide (exige poder aprobar solicitudes, con auditoría), las
 * variables con su validación, y corregir una nota que pide aprobación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
const RUTA = '/api/bancos/conceptos';
let e: EscenarioDeCheques;
let editor: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDeCheques.preparar(entorno, 'abconcep');
  editor = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Solo',
    apellidos: 'Edita conceptos',
    permisos: ['bancos.conceptos.ver', 'bancos.conceptos.crear', 'bancos.conceptos.editar'],
  });
});

const concepto = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Pago de seguro',
  aplicaA: 'debito',
  actividadDeFlujo: 'operacion',
  grupoDeFlujo: null,
  esCargoBancario: false,
  pideDatosDeIntereses: false,
  admiteFactura: false,
  activo: true,
  ...cambios,
});

describe('qué conceptos piden aprobación', () => {
  it('los de sistema y los cargos del banco no la piden; los reservados por un módulo y los comunes, sí', async () => {
    const lista = (await e.propietario.get(RUTA)).cuerpo as Array<{
      claveDeSistema: string | null;
      esCargoBancario: boolean;
      pideAprobacion: boolean;
    }>;
    const de = (clave: string) => lista.find((c) => c.claveDeSistema === clave)!;

    expect(de('sin_clasificar').pideAprobacion).toBe(false);
    expect(de('transferencia').pideAprobacion).toBe(false);
    expect(de('pago_a_proveedor').pideAprobacion).toBe(true);
    expect(lista.filter((c) => c.esCargoBancario).every((c) => !c.pideAprobacion)).toBe(true);
  });

  it('un concepto nuevo la pide por omisión, aunque lo registre quien no puede aprobar', async () => {
    const creado = await editor.post(RUTA, concepto());

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.pideAprobacion).toBe(true);
  });

  it('quien no puede aprobar solicitudes no registra un concepto que no la pide', async () => {
    const respuesta = await editor.post(RUTA, concepto({ nombre: 'Débito automático', pideAprobacion: false }));

    expect(respuesta.estado).toBe(403);
  });

  it('quien no puede aprobar tampoco la cambia al editar, pero sí edita lo demás sin tocarla', async () => {
    const creado = (await e.propietario.post(RUTA, concepto({ nombre: 'Seguro del edificio' }))).cuerpo;

    const cambio = await editor.put(
      `${RUTA}/${creado.id}`,
      concepto({ nombre: 'Seguro del edificio', pideAprobacion: false }),
    );
    const edicion = await editor.put(`${RUTA}/${creado.id}`, concepto({ nombre: 'Seguro del edificio y bodega' }));

    expect(cambio.estado).toBe(403);
    expect(edicion.estado, JSON.stringify(edicion.cuerpo)).toBe(200);
    expect(edicion.cuerpo).toMatchObject({ nombre: 'Seguro del edificio y bodega', pideAprobacion: true });
  });

  it('quien aprueba la cambia y queda en la auditoría como corrección, con cómo estaba', async () => {
    const creado = (await e.propietario.post(RUTA, concepto({ nombre: 'Préstamo bancario' }))).cuerpo;

    const cambio = await e.propietario.put(
      `${RUTA}/${creado.id}`,
      concepto({ nombre: 'Préstamo bancario', pideAprobacion: false }),
    );

    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    expect(cambio.cuerpo.pideAprobacion).toBe(false);
    const rastro = await auditoriaDe(creado.id);
    expect(rastro).toEqual([expect.objectContaining({ accion: 'corregir', recurso: 'bancos.conceptos' })]);
  });
});

describe('las variables de aprobación', () => {
  it('rechazan niveles mal armados y aceptan los buenos', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const ruta = '/api/configuracion/bancos.aprobaciones.niveles';
    const poner = (valor: unknown) => entorno.soporte.put(ruta, { nivel: 'empresa', valor, motivo: 'Prueba' });

    expect((await poner([])).estado).toBe(400);
    expect((await poner([{ desde: '10.00', aprobadores: 3 }])).estado).toBe(400);
    expect(
      (
        await poner([
          { desde: '500.00', aprobadores: 1 },
          { desde: '100.00', aprobadores: 2 },
        ])
      ).estado,
    ).toBe(400);
    expect((await poner(NIVELES_DE_PRUEBA)).estado).toBe(204);
    expect(
      (
        await entorno.soporte.put('/api/configuracion/bancos.aprobaciones.acumular_por', {
          nivel: 'empresa',
          valor: 'mes',
          motivo: 'Prueba',
        })
      ).estado,
    ).toBe(400);
  });
});

describe('corregir una nota de débito que pide aprobación', () => {
  it('subir el monto o pasar a un beneficiario que alcanza el nivel se rechaza; lo demás se corrige', async () => {
    await fijarAprobaciones(entorno, e.cuenta.empresaId, {
      ...SIN_APROBACIONES,
      notas_de_debito: true,
      niveles: NIVELES_DE_PRUEBA,
    });
    const cuerpo = {
      cuentaBancariaId: e.cuentaBancariaId,
      tipo: 'debito',
      fecha: '2026-02-03',
      monto: '200.00',
      referencia: null,
      beneficiario: 'Banca electrónica',
      observaciones: null,
      conceptoId: e.conceptoId,
    };
    const creada = await e.propietario.post('/api/bancos/notas', cuerpo);
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const corregir = (cambios: Record<string, unknown>) =>
      e.propietario.put(`/api/bancos/notas/${creada.cuerpo.id}`, { ...cuerpo, ...cambios });

    await e.propietario.post('/api/bancos/notas', { ...cuerpo, monto: '100.00', beneficiario: 'Ocupado' });
    const arriba = await corregir({ monto: '300.00' });
    const sinNivel = await corregir({ beneficiario: 'Otra persona' });
    const otroBeneficiario = await corregir({ beneficiario: 'OCUPADO' });
    const referencia = await corregir({ referencia: 'Boleta 77', fecha: '2026-02-04' });

    expect(arriba.estado).toBe(422);
    expect(arriba.cuerpo.error.codigo).toBe('correccion_requiere_aprobacion');
    expect(otroBeneficiario.cuerpo.error.codigo).toBe('correccion_requiere_aprobacion');
    expect(sinNivel.estado, 'cambiar a un beneficiario sin pagos previos no alcanza el nivel').toBe(200);
    expect(referencia.estado, JSON.stringify(referencia.cuerpo)).toBe(200);
  });
});
