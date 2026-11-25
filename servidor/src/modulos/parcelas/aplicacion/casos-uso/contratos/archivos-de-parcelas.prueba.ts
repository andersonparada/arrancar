import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DocumentoAdjuntoInexistente } from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ContratoNoVigente } from '../../../dominio/errores-de-contrato.js';
import { MedicionYaAnulada } from '../../../dominio/errores-de-parcela.js';
import type { SolicitudDeMedicion } from '../../dto/medicion.dto.js';
import { AbrirPlanoDeMedicion, SubirPlanoDeMedicion } from '../mediciones/archivo-de-medicion.js';
import { AnularMedicion } from '../mediciones/anular-medicion.js';
import { RegistrarMedicion } from '../mediciones/registrar-medicion.js';
import { EliminarParcela } from '../parcelas/eliminar-parcela.js';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';
import { AbrirDocumentoDeContrato, SubirDocumentoDeContrato } from './documento-del-contrato.js';

const pdf = (texto: string) => ({ contenido: Buffer.from(texto), nombre: `${texto}.pdf` });

const medida: SolicitudDeMedicion = {
  vigenteDesde: '2026-01-01',
  fuente: 'plano_topografico',
  cantidadOriginal: '2',
  unidadOriginal: 'manzana',
  varasPorLadoDeCuerda: null,
  cantidadUtil: null,
  documento: null,
};

let armado = {} as Awaited<ReturnType<typeof armarCasosDeContratos>>;

function casosDeArchivos() {
  const { dependencias } = armado;
  return {
    subirPlano: new SubirPlanoDeMedicion(dependencias),
    abrirPlano: new AbrirPlanoDeMedicion(dependencias),
    registrarMedicion: new RegistrarMedicion(dependencias),
    anularMedicion: new AnularMedicion(dependencias),
    eliminarParcela: new EliminarParcela(dependencias),
    subirDocumento: new SubirDocumentoDeContrato(dependencias),
    abrirDocumento: new AbrirDocumentoDeContrato(dependencias),
  };
}

let archivos: ReturnType<typeof casosDeArchivos>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
  archivos = casosDeArchivos();
});

async function medicionNueva(): Promise<{ parcelaId: string; medicionId: string }> {
  const parcelaId = armado.base.parcelaIds[0]!;
  const ficha = await archivos.registrarMedicion.ejecutar(operador, { parcelaId, solicitud: medida });
  return { parcelaId, medicionId: ficha.mediciones[0]!.id };
}

describe('el plano de la medición', () => {
  it('se sube, queda del recurso de las mediciones, se abre y se reemplaza borrando el anterior', async () => {
    const { documentos, auditoria } = armado;
    const { medicionId } = await medicionNueva();

    const ficha = await archivos.subirPlano.ejecutar(operador, { medicionId, ...pdf('uno') });
    await archivos.subirPlano.ejecutar(operador, { medicionId, ...pdf('dos') });

    expect(ficha.mediciones[0]?.archivoId).not.toBeNull();
    expect(documentos.guardados.size).toBe(1);
    expect([...documentos.guardados.values()][0]?.recursoDueno).toBe('parcelas.mediciones');
    const abierto = await archivos.abrirPlano.ejecutar(operador, medicionId);
    expect(abierto).toMatchObject({ nombre: 'plano-de-la-medicion.pdf', tipoMime: 'application/pdf' });
    expect(auditoria.entradas.filter(({ accion }) => accion === 'adjuntar')).toMatchObject([
      { recurso: 'parcelas.mediciones', anterior: { documento: 'plano', habiaArchivo: false } },
      { anterior: { documento: 'plano', habiaArchivo: true } },
    ]);
  });

  it('una medición anulada no recibe planos y qpdf ni se llama; una inexistente, tampoco', async () => {
    const { documentos } = armado;
    const { medicionId } = await medicionNueva();
    await archivos.anularMedicion.ejecutar(operador, { medicionId, solicitud: { motivo: 'Error de captura' } });

    await expect(archivos.subirPlano.ejecutar(operador, { medicionId, ...pdf('x') })).rejects.toThrow(
      MedicionYaAnulada,
    );
    await expect(archivos.subirPlano.ejecutar(operador, { medicionId: randomUUID(), ...pdf('x') })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    expect(documentos.revisiones).toBe(0);
  });

  it('sin plano no hay qué abrir', async () => {
    const { medicionId } = await medicionNueva();

    await expect(archivos.abrirPlano.ejecutar(operador, medicionId)).rejects.toBeInstanceOf(
      DocumentoAdjuntoInexistente,
    );
  });

  it('al eliminar la parcela se borran los planos de sus mediciones anuladas', async () => {
    const { documentos } = armado;
    const { parcelaId, medicionId } = await medicionNueva();
    await archivos.subirPlano.ejecutar(operador, { medicionId, ...pdf('plano') });
    await archivos.anularMedicion.ejecutar(operador, { medicionId, solicitud: { motivo: 'Error de captura' } });
    expect(documentos.guardados.size).toBe(1);

    await archivos.eliminarParcela.ejecutar(operador, parcelaId);

    expect(documentos.guardados.size).toBe(0);
  });
});

describe('el documento del contrato', () => {
  it('se sube, se abre y se reemplaza borrando el anterior, con rastro en la auditoría', async () => {
    const { casos, base, documentos, auditoria } = armado;
    const registrado = await casos.registrar.ejecutar(operador, contrato(base));

    const ficha = await archivos.subirDocumento.ejecutar(operador, { contratoId: registrado.id, ...pdf('uno') });
    await archivos.subirDocumento.ejecutar(operador, { contratoId: registrado.id, ...pdf('dos') });

    expect(ficha.archivoId).not.toBeNull();
    expect(documentos.guardados.size).toBe(1);
    expect([...documentos.guardados.values()][0]?.recursoDueno).toBe('parcelas.contratos');
    const abierto = await archivos.abrirDocumento.ejecutar(operador, registrado.id);
    expect(abierto.nombre).toBe('documento-del-contrato.pdf');
    expect(auditoria.entradas.filter(({ accion }) => accion === 'adjuntar')).toMatchObject([
      { recurso: 'parcelas.contratos', anterior: { documento: 'contrato', habiaArchivo: false } },
      { anterior: { habiaArchivo: true } },
    ]);
  });

  it('uno terminado todavía lo admite; uno anulado, no, y qpdf ni se llama', async () => {
    const { casos, base, documentos } = armado;
    const terminado = await casos.registrar.ejecutar(operador, contrato(base));
    await casos.terminar.ejecutar(operador, {
      contratoId: terminado.id,
      solicitud: { fecha: '2026-06-30', motivo: 'Venció' },
    });
    const anulado = await casos.registrar.ejecutar(
      operador,
      contrato(base, { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' }),
    );
    await casos.anular.ejecutar(operador, { contratoId: anulado.id, solicitud: { motivo: 'Error' } });

    await archivos.subirDocumento.ejecutar(operador, { contratoId: terminado.id, ...pdf('firmado') });
    await expect(archivos.subirDocumento.ejecutar(operador, { contratoId: anulado.id, ...pdf('x') })).rejects.toThrow(
      ContratoNoVigente,
    );

    expect(documentos.revisiones).toBe(1);
  });

  it('sin documento no hay qué abrir y un contrato inexistente no existe', async () => {
    const { casos, base } = armado;
    const registrado = await casos.registrar.ejecutar(operador, contrato(base));

    await expect(archivos.abrirDocumento.ejecutar(operador, registrado.id)).rejects.toBeInstanceOf(
      DocumentoAdjuntoInexistente,
    );
    await expect(archivos.subirDocumento.ejecutar(operador, { contratoId: randomUUID(), ...pdf('x') })).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('al eliminar el contrato se borra su documento', async () => {
    const { casos, base, documentos } = armado;
    const futuro = { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' };
    const registrado = await casos.registrar.ejecutar(operador, contrato(base, futuro));
    await archivos.subirDocumento.ejecutar(operador, { contratoId: registrado.id, ...pdf('firmado') });

    await casos.eliminar.ejecutar(operador, registrado.id);

    expect(documentos.guardados.size).toBe(0);
  });
});
