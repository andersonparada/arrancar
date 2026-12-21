import { describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { MontosSinPermiso } from '../../dominio/errores-de-puesto.js';
import { CertificadoDeRelacionVigente } from '../../dominio/errores-de-impresion.js';
import { GeneradorPdfkitDeCertificado } from '../../infraestructura/pdf/generador-pdfkit-de-certificado.js';
import { GenerarCertificadoDeTrabajo } from '../casos-uso/impresion/generar-certificado-de-trabajo.js';
import type { DatosDelPdfDeCertificado, DatosParaElCertificado } from '../dto/certificado.dto.js';
import { armarCertificado, partirEnLineas } from './certificado-de-trabajo.js';

const DATOS: DatosParaElCertificado = {
  trabajador: { nombre: 'Ana Pérez', codigo: 'T-001' },
  fechaDeInicio: '2025-03-01',
  antiguedadDesde: '2025-03-01',
  fechaDeFin: '2026-03-06',
  causaDeFin: 'renuncia',
  nombreDelPuesto: 'Jornalero',
  claseDeTrabajo: 'manual',
  ultimoPeriodo: { desde: '2026-03-02', hasta: '2026-03-08', ordinario: 84_000, extraordinario: 12_550 },
};

describe('el certificado de trabajo (CT art. 87)', () => {
  it('lleva solo lo que lista el artículo: fechas, clase de trabajo y salario ordinario y extraordinario', () => {
    const { filas, pedidos } = armarCertificado(DATOS, {});

    expect(filas.map(({ rotulo }) => rotulo)).toEqual([
      'Trabajador',
      'Fecha de entrada',
      'Fecha de salida',
      'Clase de trabajo',
      'Último período de pago',
      'Salario ordinario',
      'Salario extraordinario',
    ]);
    expect(filas.find(({ rotulo }) => rotulo === 'Salario ordinario')?.valor).toBe('Q 840.00');
    expect(filas.find(({ rotulo }) => rotulo === 'Salario extraordinario')?.valor).toBe('Q 125.50');
    expect(pedidos).toEqual([]);
  });

  it('eficiencia, conducta y causa constan solo si el trabajador las pide', () => {
    const { pedidos } = armarCertificado(DATOS, { eficiencia: ' Muy buena ', conducta: 'Excelente', causa: true });

    expect(pedidos.map(({ rotulo, lineas }) => [rotulo, lineas])).toEqual([
      ['Eficiencia', ['Muy buena']],
      ['Conducta', ['Excelente']],
      ['Causa de la terminación', ['Renuncia del trabajador']],
    ]);
    expect(armarCertificado(DATOS, { eficiencia: '  ', causa: false }).pedidos).toEqual([]);
  });

  it('el despido indirecto consta sin afirmar ni negar la falta del patrono (CT art. 87)', () => {
    const { pedidos } = armarCertificado({ ...DATOS, causaDeFin: 'despido_indirecto' }, { causa: true });
    const texto = pedidos.flatMap(({ lineas }) => lineas).join(' ');

    expect(texto).toContain('invocó causa imputable al patrono');
    expect(texto).not.toContain('justa causa');
  });

  it('muestra la antigüedad reconocida solo si es anterior a la entrada, y no inventa un salario sin pagos', () => {
    const { filas } = armarCertificado({ ...DATOS, antiguedadDesde: '2024-01-15', ultimoPeriodo: null }, {});

    expect(filas).toContainEqual({ rotulo: 'Antigüedad reconocida desde', valor: '2024-01-15' });
    expect(filas.at(-1)).toEqual({
      rotulo: 'Salario del último período de pago',
      valor: 'Sin pagos registrados en el sistema',
    });
  });

  it('no dice «nada se me adeuda» ni renuncia de derechos', () => {
    const { nota, filas } = armarCertificado(DATOS, {});

    expect(JSON.stringify({ nota, filas })).not.toMatch(/adeud|renuncia a/i);
  });

  it('parte los textos largos en líneas sin cortar palabras', () => {
    const lineas = partirEnLineas('palabra '.repeat(30), 40);

    expect(lineas.length).toBeGreaterThan(1);
    expect(lineas.every((linea) => linea.length <= 40)).toBe(true);
    expect(lineas.join(' ')).toBe('palabra '.repeat(30).trim());
  });
});

function casoDeUso(datos: DatosParaElCertificado | null, falla: { error?: Error } = {}) {
  const dibujados: DatosDelPdfDeCertificado[] = [];
  const auditoria = new AuditoriaEnMemoria();
  const caso = new GenerarCertificadoDeTrabajo({
    auditoria,
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    certificados: { datos: async () => datos },
    empresa: { datos: async () => ({ nombre: 'Finca La Esperanza', nit: '1234567-8' }) },
    generador: {
      generar: async (pdf) => {
        if (falla.error !== undefined) throw falla.error;
        dibujados.push(pdf);
        return Buffer.from('%PDF-');
      },
    },
  });
  return { caso, dibujados, auditoria };
}

const OPERADOR = operadorDePrueba();
const CON_MONTOS = { verMontos: true };

describe('GenerarCertificadoDeTrabajo', () => {
  it('genera el PDF con el nombre del archivo saneado', async () => {
    const { caso, dibujados } = casoDeUso({ ...DATOS, trabajador: { nombre: 'Ana', codigo: '../T 1' } });

    const archivo = await caso.ejecutar(OPERADOR, { relacionId: 'r', vista: CON_MONTOS, pedido: {} });

    expect(archivo.nombre).toBe('certificado-de-trabajo-___T_1.pdf');
    expect(dibujados[0]?.empresa.nombre).toBe('Finca La Esperanza');
  });

  it('exige ver montos, que la relación exista y que haya terminado', async () => {
    const pedido = { relacionId: 'r', pedido: {} };

    await expect(casoDeUso(DATOS).caso.ejecutar(OPERADOR, { ...pedido, vista: { verMontos: false } })).rejects.toThrow(
      MontosSinPermiso,
    );
    await expect(casoDeUso(null).caso.ejecutar(OPERADOR, { ...pedido, vista: CON_MONTOS })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(
      casoDeUso({ ...DATOS, fechaDeFin: null }).caso.ejecutar(OPERADOR, { ...pedido, vista: CON_MONTOS }),
    ).rejects.toThrow(CertificadoDeRelacionVigente);
  });
});

describe('auditoría del certificado', () => {
  it('si el PDF falla no queda entrada: la auditoría prueba que se generó, no que se intentó', async () => {
    const falla = { error: new Error('cola llena') as Error | undefined };
    const { caso, auditoria } = casoDeUso(DATOS, falla);

    await expect(caso.ejecutar(OPERADOR, { relacionId: 'r1', vista: CON_MONTOS, pedido: {} })).rejects.toThrow(
      'cola llena',
    );
    expect(auditoria.entradas).toHaveLength(0);

    falla.error = undefined;
    await caso.ejecutar(OPERADOR, { relacionId: 'r1', vista: CON_MONTOS, pedido: {} });
    expect(auditoria.entradas).toHaveLength(1);
  });

  it('cada impresión deja una entrada con los apartados opcionales y sin sus textos', async () => {
    const { caso, auditoria } = casoDeUso(DATOS);

    await caso.ejecutar(OPERADOR, { relacionId: 'r1', vista: CON_MONTOS, pedido: {} });
    await caso.ejecutar(OPERADOR, {
      relacionId: 'r1',
      vista: CON_MONTOS,
      pedido: { eficiencia: 'Muy buena', causa: true },
    });

    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'planilla.certificados-de-trabajo',
        registroId: 'r1',
        accion: 'imprimir',
        anterior: { eficiencia: false, conducta: false, causa: false },
      }),
      expect.objectContaining({ anterior: { eficiencia: true, conducta: false, causa: true } }),
    ]);
    expect(JSON.stringify(auditoria.entradas)).not.toContain('Muy buena');
  });

  it('si el certificado no se puede dar (vigente, inexistente, sin montos) no deja rastro', async () => {
    const vigente = casoDeUso({ ...DATOS, fechaDeFin: null });
    await expect(vigente.caso.ejecutar(OPERADOR, { relacionId: 'r', vista: CON_MONTOS, pedido: {} })).rejects.toThrow(
      CertificadoDeRelacionVigente,
    );
    await expect(
      casoDeUso(DATOS).caso.ejecutar(OPERADOR, { relacionId: 'r', vista: { verMontos: false }, pedido: {} }),
    ).rejects.toThrow(MontosSinPermiso);
    expect(vigente.auditoria.entradas).toHaveLength(0);
  });
});

describe('PDF del certificado con pdfkit', () => {
  it('sale un PDF de una página, sin enlaces ni archivos incrustados', async () => {
    const certificado = armarCertificado(DATOS, { eficiencia: 'Muy buena', causa: true });
    const pdf = await new GeneradorPdfkitDeCertificado().generar({
      empresa: { nombre: 'Finca La Esperanza', nit: null },
      certificado,
      trabajador: DATOS.trabajador,
    });
    const texto = pdf.toString('latin1');

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect((texto.match(/\/Type \/Page\b(?!s)/g) ?? []).length).toBe(1);
    expect(texto).not.toMatch(/\/URI|\/JavaScript|\/EmbeddedFile|\/Launch/);
  });
});
