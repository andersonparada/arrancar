import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DocumentoAdjuntoInexistente } from '../../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../../core/compartido/dominio/identificador.js';
import { DocumentosEnMemoria } from '../../../../../core/compartido/pruebas/documentos-en-memoria.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Inmueble } from '../../../../dominio/inmueble.js';
import { InmueblesEnMemoria } from '../../../../pruebas/dobles-de-inmuebles.js';
import { ValoresDeInmuebleEnMemoria } from '../../../../pruebas/dobles-de-valores-de-inmueble.js';
import type { SolicitudDeValorDeInmueble } from '../../../dto/valor-de-inmueble.dto.js';
import { EliminarInmueble } from '../eliminar-inmueble.js';
import { EliminarValorDeInmueble } from '../valores/eliminar-valor-de-inmueble.js';
import { RegistrarValorDeInmueble } from '../valores/registrar-valor-de-inmueble.js';
import { AvisosDeValorEnMemoria } from '../../../../pruebas/dobles-de-valores-de-inmueble.js';
import { AbrirDocumentoDeValor, SubirDocumentoDeValor } from '../valores/documento-de-valor.js';
import { AbrirEscrituraDeInmueble, SubirEscrituraDeInmueble } from './escritura-de-inmueble.js';

const operador = operadorDePrueba();
const pdf = (texto: string) => ({ contenido: Buffer.from(texto), nombre: `${texto}.pdf` });
const valorSolicitado: SolicitudDeValorDeInmueble = {
  fuente: 'matricula_fiscal',
  vigenteDesde: '2026-01-01',
  origen: 'avaluo_dicabi',
  valorTerreno: null,
  valorConstrucciones: null,
  valorCultivosPermanentes: null,
  valorTotal: '1000000.00',
  categoriaIusi: null,
  documento: null,
};

let inmuebles: InmueblesEnMemoria;
let valores: ValoresDeInmuebleEnMemoria;
let documentos: DocumentosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let inmuebleId: string;

async function inmuebleNuevo(): Promise<string> {
  const inmueble = Inmueble.crear(Identificador.desde(operador.empresaId), {
    nombre: 'Finca',
    situacionRegistral: 'posesorio',
    registro: null,
    numeroDeFinca: null,
    folio: null,
    libro: null,
    departamentoRegistral: null,
    documentoPosesorio: 'Escritura 1',
    titulacionSupletoriaEnTramite: false,
    titularidad: 'propia',
    porcentajeDeCopropiedad: null,
    titular: null,
    matriculaFiscal: null,
    administraIusi: null,
    codigoCatastral: null,
    departamentoCodigo: null,
    municipioCodigo: null,
    direccion: null,
    superficieRegistralM2: null,
    cantidadOriginal: null,
    unidadOriginal: null,
    varasPorLadoDeCuerda: null,
    localidadId: null,
    observaciones: null,
  });
  await inmuebles.agregar(inmueble);
  return inmueble.id.valor;
}

function armar() {
  inmuebles = new InmueblesEnMemoria();
  valores = new ValoresDeInmuebleEnMemoria();
  documentos = new DocumentosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const base = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), documentos, auditoria };
  const escritura = { ...base, repositorio: inmuebles, consultas: inmuebles };
  const valor = { ...base, inmuebles, repositorio: valores, consultas: valores };
  const deValores = { ...valor, avisos: new AvisosDeValorEnMemoria() };
  return {
    subirEscritura: new SubirEscrituraDeInmueble(escritura),
    abrirEscritura: new AbrirEscrituraDeInmueble(escritura),
    subirDocumento: new SubirDocumentoDeValor(valor),
    abrirDocumento: new AbrirDocumentoDeValor(valor),
    registrarValor: new RegistrarValorDeInmueble(deValores),
    eliminarValor: new EliminarValorDeInmueble(deValores),
    eliminarInmueble: new EliminarInmueble({ ...base, repositorio: inmuebles, consultas: inmuebles, valores }),
  };
}

let casos: ReturnType<typeof armar>;

beforeEach(async () => {
  casos = armar();
  inmuebleId = await inmuebleNuevo();
});

describe('la escritura del inmueble', () => {
  it('se sube, se revisa una vez, queda del recurso del inmueble y se abre con nombre del servidor', async () => {
    const dto = await casos.subirEscritura.ejecutar(operador, { inmuebleId, ...pdf('escritura') });

    expect(dto.escrituraArchivoId).not.toBeNull();
    expect(documentos.revisiones).toBe(1);
    expect([...documentos.guardados.values()].map((g) => g.recursoDueno)).toEqual(['empresas.inmuebles']);
    const abierta = await casos.abrirEscritura.ejecutar(operador, inmuebleId);
    expect(abierta).toMatchObject({ nombre: 'escritura-del-inmueble.pdf', tipoMime: 'application/pdf' });
  });

  it('al reemplazarla borra la anterior y la auditoría lo anota', async () => {
    const primera = await casos.subirEscritura.ejecutar(operador, { inmuebleId, ...pdf('uno') });

    const segunda = await casos.subirEscritura.ejecutar(operador, { inmuebleId, ...pdf('dos') });

    expect(segunda.escrituraArchivoId).not.toBe(primera.escrituraArchivoId);
    expect(documentos.guardados.size).toBe(1);
    expect(auditoria.entradas).toMatchObject([
      { recurso: 'empresas.inmuebles', accion: 'adjuntar', anterior: { documento: 'escritura', habiaArchivo: false } },
      { accion: 'adjuntar', anterior: { documento: 'escritura', habiaArchivo: true } },
    ]);
  });

  it('sin escritura no hay qué abrir; un inmueble inexistente ni se revisa', async () => {
    await expect(casos.abrirEscritura.ejecutar(operador, inmuebleId)).rejects.toBeInstanceOf(
      DocumentoAdjuntoInexistente,
    );
    await expect(casos.subirEscritura.ejecutar(operador, { inmuebleId: randomUUID(), ...pdf('x') })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    expect(documentos.revisiones).toBe(0);
  });

  it('si el archivo no se acepta no queda nada guardado', async () => {
    documentos.errorAlRevisar = new Error('no es un PDF');

    await expect(casos.subirEscritura.ejecutar(operador, { inmuebleId, ...pdf('x') })).rejects.toThrow('no es un PDF');

    expect(documentos.guardados.size).toBe(0);
    expect(auditoria.entradas).toEqual([]);
  });

  it('al eliminar el inmueble se borran su escritura y los documentos de sus valores', async () => {
    await casos.subirEscritura.ejecutar(operador, { inmuebleId, ...pdf('escritura') });
    const valor = await casos.registrarValor.ejecutar(operador, { inmuebleId, solicitud: valorSolicitado });
    await casos.subirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id, ...pdf('avaluo') });
    expect(documentos.guardados.size).toBe(2);

    await casos.eliminarInmueble.ejecutar(operador, inmuebleId);

    expect(documentos.guardados.size).toBe(0);
  });
});

describe('el documento del valor', () => {
  it('se sube al valor, se abre y se reemplaza borrando el anterior', async () => {
    const valor = await casos.registrarValor.ejecutar(operador, { inmuebleId, solicitud: valorSolicitado });

    const con = await casos.subirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id, ...pdf('uno') });
    await casos.subirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id, ...pdf('dos') });

    expect(con.archivoId).not.toBeNull();
    expect(documentos.guardados.size).toBe(1);
    const abierto = await casos.abrirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id });
    expect(abierto.nombre).toBe('documento-del-valor.pdf');
    expect(auditoria.acciones()).toEqual(['empresas.inmuebles:adjuntar', 'empresas.inmuebles:adjuntar']);
  });

  it('un valor de otro inmueble o inexistente no recibe archivos y sin documento no se abre', async () => {
    const valor = await casos.registrarValor.ejecutar(operador, { inmuebleId, solicitud: valorSolicitado });

    await expect(
      casos.subirDocumento.ejecutar(operador, { inmuebleId: randomUUID(), valorId: valor.id, ...pdf('x') }),
    ).rejects.toThrow(RecursoNoEncontrado);
    await expect(
      casos.subirDocumento.ejecutar(operador, { inmuebleId, valorId: randomUUID(), ...pdf('x') }),
    ).rejects.toThrow(RecursoNoEncontrado);
    await expect(casos.abrirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id })).rejects.toBeInstanceOf(
      DocumentoAdjuntoInexistente,
    );
    expect(documentos.revisiones).toBe(0);
  });

  it('al eliminar el valor se borra su documento', async () => {
    const valor = await casos.registrarValor.ejecutar(operador, { inmuebleId, solicitud: valorSolicitado });
    await casos.subirDocumento.ejecutar(operador, { inmuebleId, valorId: valor.id, ...pdf('avaluo') });

    await casos.eliminarValor.ejecutar(operador, { inmuebleId, valorId: valor.id });

    expect(documentos.guardados.size).toBe(0);
  });
});
