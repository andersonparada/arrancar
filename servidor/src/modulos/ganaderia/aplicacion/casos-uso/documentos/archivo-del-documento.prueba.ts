import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DocumentoAdjuntoInexistente } from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DocumentosEnMemoria } from '../../../../core/compartido/pruebas/documentos-en-memoria.js';
import type { DuenoDeDocumento } from '../../../dominio/documento-de-respaldo.js';
import { DocumentosDeRespaldoEnMemoria } from '../../../pruebas/dobles-de-documentos-de-respaldo.js';
import { AbrirArchivoDeDocumento, SubirArchivoDeDocumento } from './archivo-del-documento.js';
import {
  AgregarDocumentoDeRespaldo,
  QuitarDocumentoDeRespaldo,
  RECURSO_DE_DOCUMENTOS,
} from './documentos-de-respaldo.js';

const operador = operadorDePrueba();
const dueno: DuenoDeDocumento = { tipo: 'baja', id: randomUUID() };
const pdf = (texto: string) => ({ contenido: Buffer.from(texto), nombre: `${texto}.pdf` });

function armar() {
  const documentos = new DocumentosDeRespaldoEnMemoria();
  documentos.habilitarDueno(dueno);
  const archivos = new DocumentosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    documentos,
    auditoria,
    reloj: new RelojFijo('2026-09-29'),
    archivos,
  };
  return {
    archivos,
    auditoria,
    agregar: new AgregarDocumentoDeRespaldo(dependencias),
    subir: new SubirArchivoDeDocumento(dependencias),
    abrir: new AbrirArchivoDeDocumento(dependencias),
    quitar: new QuitarDocumentoDeRespaldo(dependencias),
  };
}

let armado: ReturnType<typeof armar>;
let documentoId: string;

beforeEach(async () => {
  armado = armar();
  const solicitud = { clase: 'acta_notarial' as const, numero: 'A-1', fecha: '2026-09-01', emitidoPor: 'Notario' };
  documentoId = (await armado.agregar.ejecutar(operador, { dueno, solicitud })).id;
});

describe('archivo de un documento de respaldo', () => {
  it('se sube como archivo de los documentos, se abre y al reemplazarlo borra el anterior', async () => {
    const primero = await armado.subir.ejecutar(operador, { dueno, documentoId, ...pdf('uno') });
    const segundo = await armado.subir.ejecutar(operador, { dueno, documentoId, ...pdf('dos') });

    expect(primero.archivoId).not.toBeNull();
    expect(segundo.archivoId).not.toBe(primero.archivoId);
    expect(armado.archivos.guardados.size).toBe(1);
    expect([...armado.archivos.guardados.values()][0]?.recursoDueno).toBe(RECURSO_DE_DOCUMENTOS);
    const abierto = await armado.abrir.ejecutar(operador, { dueno, documentoId });
    expect(abierto.nombre).toMatch(/^acta-notarial-[0-9a-f]{8}\.pdf$/);
    expect(armado.auditoria.entradas).toMatchObject([
      { recurso: RECURSO_DE_DOCUMENTOS, accion: 'adjuntar', anterior: { clase: 'acta_notarial', habiaArchivo: false } },
      { accion: 'adjuntar', anterior: { habiaArchivo: true } },
    ]);
  });

  it('sin archivo, abrir avisa', async () => {
    await expect(armado.abrir.ejecutar(operador, { dueno, documentoId })).rejects.toThrow(DocumentoAdjuntoInexistente);
  });

  it('un documento de otro dueño o inexistente no recibe ni entrega archivos', async () => {
    const ajeno: DuenoDeDocumento = { tipo: 'venta', id: randomUUID() };

    await expect(armado.subir.ejecutar(operador, { dueno: ajeno, documentoId, ...pdf('x') })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(armado.abrir.ejecutar(operador, { dueno, documentoId: randomUUID() })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    expect(armado.archivos.revisiones).toBe(0);
  });

  it('quitar el documento borra su archivo y deja «quitar» en la auditoría', async () => {
    await armado.subir.ejecutar(operador, { dueno, documentoId, ...pdf('acta') });

    await armado.quitar.ejecutar(operador, { dueno, documentoId });

    expect(armado.archivos.guardados.size).toBe(0);
    expect(armado.auditoria.acciones().at(-1)).toBe('ganaderia.documentos:quitar');
  });
});
