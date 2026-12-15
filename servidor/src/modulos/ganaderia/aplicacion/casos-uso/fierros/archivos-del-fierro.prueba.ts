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
import { FierrosEnMemoria } from '../../../pruebas/dobles-de-fierros.js';
import { AbrirArchivoDeFierro, QuitarArchivoDeFierro, SubirArchivoDeFierro } from './archivos-del-fierro.js';
import { CrearFierro } from './crear-fierro.js';
import { EliminarFierro } from './eliminar-fierro.js';

const operador = operadorDePrueba();
const pdf = (texto: string) => ({ contenido: Buffer.from(texto), nombre: `${texto}.pdf` });

function armar() {
  const registros = new FierrosEnMemoria();
  const documentos = new DocumentosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    reloj: new RelojFijo('2026-09-29'),
    documentos,
  };
  return {
    documentos,
    auditoria,
    crear: new CrearFierro(dependencias),
    subir: new SubirArchivoDeFierro(dependencias),
    abrir: new AbrirArchivoDeFierro(dependencias),
    quitar: new QuitarArchivoDeFierro(dependencias),
    eliminar: new EliminarFierro(dependencias),
  };
}

let armado: ReturnType<typeof armar>;
let fierroId: string;

beforeEach(async () => {
  armado = armar();
  const fierro = await armado.crear.ejecutar(operador, {
    nombre: 'Fierro de prueba',
    numeroDeRegistro: null,
    fechaDeRegistro: null,
    registradoEn: null,
    titular: null,
    activo: true,
  });
  fierroId = fierro.id;
});

describe('imagen y documento del fierro', () => {
  it('se suben como archivos del recurso de los fierros, cada uno en su casilla', async () => {
    const conImagen = await armado.subir.ejecutar(operador, { fierroId, cual: 'imagen', ...pdf('marca') });
    const ficha = await armado.subir.ejecutar(operador, { fierroId, cual: 'documento', ...pdf('registro') });

    expect(conImagen.imagenArchivoId).not.toBeNull();
    expect(ficha.documentoArchivoId).not.toBeNull();
    expect(ficha.imagenArchivoId).toBe(conImagen.imagenArchivoId);
    expect([...armado.documentos.guardados.values()].map((g) => g.recursoDueno)).toEqual([
      'ganaderia.fierros',
      'ganaderia.fierros',
    ]);
  });

  it('al reemplazar, el archivo anterior se borra y la auditoría anota «adjuntar»', async () => {
    await armado.subir.ejecutar(operador, { fierroId, cual: 'imagen', ...pdf('uno') });
    await armado.subir.ejecutar(operador, { fierroId, cual: 'imagen', ...pdf('dos') });

    expect(armado.documentos.guardados.size).toBe(1);
    expect(armado.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.fierros', accion: 'adjuntar', anterior: { documento: 'imagen', habiaArchivo: false } },
      { accion: 'adjuntar', anterior: { documento: 'imagen', habiaArchivo: true } },
    ]);
  });

  it('se abren con un nombre armado por el servidor; sin archivo, avisa', async () => {
    await expect(armado.abrir.ejecutar(operador, { fierroId, cual: 'imagen' })).rejects.toThrow(
      DocumentoAdjuntoInexistente,
    );

    await armado.subir.ejecutar(operador, { fierroId, cual: 'documento', ...pdf('registro') });
    const abierto = await armado.abrir.ejecutar(operador, { fierroId, cual: 'documento' });

    expect(abierto).toMatchObject({ nombre: 'documento-del-fierro.pdf', tipoMime: 'application/pdf' });
  });

  it('quitar borra el archivo y deja la auditoría «quitar» con el fierro como estaba', async () => {
    await armado.subir.ejecutar(operador, { fierroId, cual: 'imagen', ...pdf('marca') });

    const ficha = await armado.quitar.ejecutar(operador, { fierroId, cual: 'imagen' });

    expect(ficha.imagenArchivoId).toBeNull();
    expect(armado.documentos.guardados.size).toBe(0);
    expect(armado.auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'ganaderia.fierros',
      accion: 'quitar',
      registroId: fierroId,
      anterior: { quitado: 'imagen', nombre: 'Fierro de prueba' },
    });
    await expect(armado.quitar.ejecutar(operador, { fierroId, cual: 'imagen' })).rejects.toThrow(
      DocumentoAdjuntoInexistente,
    );
  });

  it('eliminar el fierro borra sus dos archivos', async () => {
    await armado.subir.ejecutar(operador, { fierroId, cual: 'imagen', ...pdf('marca') });
    await armado.subir.ejecutar(operador, { fierroId, cual: 'documento', ...pdf('registro') });

    await armado.eliminar.ejecutar(operador, fierroId);

    expect(armado.documentos.guardados.size).toBe(0);
  });

  it('un fierro inexistente no recibe archivos y qpdf ni se llama', async () => {
    const pedido = { fierroId: randomUUID(), cual: 'imagen' as const, ...pdf('x') };

    await expect(armado.subir.ejecutar(operador, pedido)).rejects.toThrow(RecursoNoEncontrado);
    expect(armado.documentos.revisiones).toBe(0);
  });
});
