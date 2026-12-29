import { describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../compartido/aplicacion/errores.js';
import { AlmacenamientoEnMemoria, operadorDePrueba } from '../../compartido/pruebas/dobles-compartidos.js';
import { XmlNoAceptado } from '../../compartido/dominio/xml/filtro-de-xml.js';
import { RutasDeArchivo } from '../dominio/rutas-de-archivo.js';
import { RepositorioArchivosEnMemoria, TareasEnMemoria } from '../pruebas/dobles-de-archivos.js';
import { GestorDeXml } from './gestor-de-xml.js';

const RECURSO = 'modulo.solicitudes';
const XML = Buffer.from('<?xml version="1.0"?><a>ñ</a>');

function preparar() {
  const repositorio = new RepositorioArchivosEnMemoria();
  const almacenamiento = new AlmacenamientoEnMemoria();
  const gestor = new GestorDeXml({ repositorio, almacenamiento, tareas: new TareasEnMemoria() });
  return { repositorio, gestor };
}

const guardar = (gestor: GestorDeXml, contenido: Buffer) =>
  gestor.guardar(operadorDePrueba(), { contenido, nombre: 'factura.xml', recursoDueno: RECURSO });

describe('GestorDeXml', () => {
  it('guarda los bytes tal como llegaron, en una ruta que el depurador reconoce', async () => {
    const { gestor, repositorio } = preparar();

    const { id } = await guardar(gestor, XML);

    expect(RutasDeArchivo.esGenerada(repositorio.guardados[0]!.rutaOriginal)).toBe(true);
    await expect(gestor.leer(id, RECURSO)).resolves.toEqual(XML);
  });

  it('no guarda lo que el filtro rechaza', async () => {
    const { gestor, repositorio } = preparar();

    await expect(guardar(gestor, Buffer.from('<!DOCTYPE a><a/>'))).rejects.toThrow(XmlNoAceptado);
    expect(repositorio.guardados).toHaveLength(0);
  });

  it('solo lo entrega a su dueño', async () => {
    const { gestor } = preparar();
    const { id } = await guardar(gestor, XML);

    await expect(gestor.leer(id, 'otro.recurso')).rejects.toThrow(RecursoNoEncontrado);
  });
});
