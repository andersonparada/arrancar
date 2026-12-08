import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConsultasEnMemoria, DocumentosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import { CambiarVencimiento } from './cambiar-vencimiento.js';
import { ListarDocumentos } from './listar-documentos.js';
import { ObtenerDocumento } from './obtener-documento.js';
import { RegistrarContrasenaDelCliente } from './registrar-contrasena.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const CLIENTE = crypto.randomUUID();

let documentos: DocumentosEnMemoria;
let consultas: ConsultasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let dependencias: ConstructorParameters<typeof CambiarVencimiento>[0];

beforeEach(() => {
  documentos = new DocumentosEnMemoria();
  consultas = new ConsultasEnMemoria(documentos);
  auditoria = new AuditoriaEnMemoria();
  dependencias = {
    guardia: guardiaDePrueba(),
    documentos,
    consultas,
    reloj: new RelojFijo('2026-05-01'),
    auditoria,
  };
});

describe('CambiarVencimiento', () => {
  it('cambia el vencimiento y audita corregir con el documento como estaba', async () => {
    const cargo = documentos.sembrar({ clienteId: CLIENTE });
    const { documento, avisos } = await new CambiarVencimiento(dependencias).ejecutar(operador, {
      id: cargo.id,
      vencimiento: '2026-04-30',
    });
    expect(documento.vencimiento).toBe('2026-04-30');
    expect(documento.vencido).toBe(true);
    expect(avisos).toEqual([]);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.documentos',
      accion: 'corregir',
      anterior: { vencimiento: '2026-04-10', vencimientoNuevo: '2026-04-30' },
    });
  });

  it('no deja vencer antes de la emisión', async () => {
    const cargo = documentos.sembrar({});
    await expect(
      new CambiarVencimiento(dependencias).ejecutar(operador, { id: cargo.id, vencimiento: '2026-03-09' }),
    ).rejects.toMatchObject({ codigo: 'vencimiento_invalido' });
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('un abono no vence', async () => {
    const abono = documentos.sembrar({ clase: 'abono', vencimiento: null });
    await expect(
      new CambiarVencimiento(dependencias).ejecutar(operador, { id: abono.id, vencimiento: '2026-04-30' }),
    ).rejects.toMatchObject({ codigo: 'documento_no_editable' });
  });

  it('avisa, pero cambia, si el cargo ya está saldado', async () => {
    const cargo = documentos.sembrar({ serie: 'A', numero: '8' });
    consultas.saldados.add(cargo.id);
    const { avisos } = await new CambiarVencimiento(dependencias).ejecutar(operador, {
      id: cargo.id,
      vencimiento: '2026-04-30',
    });
    expect(avisos[0]).toContain('A-8');
  });

  it('un documento inexistente no se encuentra', async () => {
    await expect(
      new CambiarVencimiento(dependencias).ejecutar(operador, { id: crypto.randomUUID(), vencimiento: '2026-04-30' }),
    ).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('RegistrarContrasenaDelCliente', () => {
  const contrasena = { numero: ' C-100 ', fecha: '2026-03-12', fechaProbableDePago: '2026-04-05' };

  it('anota la misma contraseña en varias facturas del mismo cliente', async () => {
    const a = documentos.sembrar({ clienteId: CLIENTE });
    const b = documentos.sembrar({ clienteId: CLIENTE });
    const resultado = await new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, {
      documentoIds: [a.id, b.id],
      contrasena,
    });
    expect(resultado.map((dto) => dto.contrasenaDelCliente)).toEqual(['C-100', 'C-100']);
    expect(resultado[0]).toMatchObject({ fechaDeContrasena: '2026-03-12', fechaProbableDePago: '2026-04-05' });
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('audita corregir solo las facturas que ya tenían contraseña', async () => {
    const nueva = documentos.sembrar({ clienteId: CLIENTE });
    const vieja = documentos.sembrar({
      clienteId: CLIENTE,
      contrasenaDelCliente: 'C-1',
      fechaDeContrasena: '2026-03-11',
    });
    await new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, {
      documentoIds: [nueva.id, vieja.id],
      contrasena,
    });
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({ registroId: vieja.id, accion: 'corregir' });
  });

  it('rechaza facturas de clientes distintos', async () => {
    const a = documentos.sembrar({ clienteId: CLIENTE });
    const b = documentos.sembrar({ clienteId: crypto.randomUUID() });
    await expect(
      new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, { documentoIds: [a.id, b.id], contrasena }),
    ).rejects.toMatchObject({ codigo: 'contrasena_de_varios_clientes' });
  });

  it('rechaza un abono, una factura anulada o una que no existe', async () => {
    const abono = documentos.sembrar({ clase: 'abono', vencimiento: null });
    const anulada = documentos.sembrar({ estado: 'anulado' });
    const casos = [[abono.id], [anulada.id]];
    for (const documentoIds of casos) {
      await expect(
        new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, { documentoIds, contrasena }),
      ).rejects.toMatchObject({ codigo: 'documento_no_editable' });
    }
    await expect(
      new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, {
        documentoIds: [crypto.randomUUID()],
        contrasena,
      }),
    ).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });

  it('rechaza una fecha anterior a la emisión', async () => {
    const cargo = documentos.sembrar({});
    await expect(
      new RegistrarContrasenaDelCliente(dependencias).ejecutar(operador, {
        documentoIds: [cargo.id],
        contrasena: { ...contrasena, fecha: '2026-03-01' },
      }),
    ).rejects.toMatchObject({ codigo: 'contrasena_invalida' });
  });
});

describe('consultas', () => {
  it('la lista y la ficha traen el saldo y el cliente', async () => {
    const cargo = documentos.sembrar({ clienteId: CLIENTE });
    const lista = await new ListarDocumentos(dependencias).ejecutar(operador, {
      filtro: { estado: 'vigente' },
      paginacion: { pagina: 1, limite: 50 },
    });
    expect(lista.total).toBe(1);
    expect(lista.elementos[0]).toMatchObject({ saldo: '112.00', clienteNombre: 'Cliente de prueba', vencido: true });
    const ficha = await new ObtenerDocumento(dependencias).ejecutar(operador, cargo.id);
    expect(ficha.id).toBe(cargo.id);
  });
});
