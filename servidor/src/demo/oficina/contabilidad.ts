/** Iniciar la contabilidad de una empresa: nomenclatura, enlaces, apertura y el cierre de la carga inicial. */
import { FalloDeDemo, type ClienteDeDemo } from '../cliente.js';
import { q } from '../comunes.js';
import { enlacesDe, libroDeEnlaces } from './enlaces.js';
import type { Libros } from './empresa.js';
import { codigoDe, libroDeCuentas } from './nomenclatura.js';
import { libroDeExcel } from '../excel.js';

const RUTA = '/api/contabilidad';

/** Los nombres que salen bajo las firmas del balance y del estado de resultados. */
export const FIRMAS_DE_EJEMPLO = {
  firmaRepresentante: 'Julio Cedral (ejemplo)',
  firmaContador: 'Berta Platanar (ejemplo)',
  registroDelContador: '0000 (ejemplo)',
};

interface Importacion {
  guardado: boolean;
  errores: { fila: number; columna: string | null; mensaje: string }[];
}

async function importar(cliente: ClienteDeDemo, ruta: string, archivo: Buffer): Promise<void> {
  const resultado = await cliente.subir<Importacion>(`${ruta}/importar?ensayo=false`, archivo, 'demo.xlsx');
  if (resultado.guardado) return;
  const errores = resultado.errores.map((e) => `fila ${e.fila}, ${e.columna}: ${e.mensaje}`).join('; ');
  throw new FalloDeDemo(`No se importó ${ruta}: ${errores}`);
}

async function enlazar(libros: Libros): Promise<void> {
  // Planilla crea sus conceptos de ley al consultarlos, y los enlaces del gasto se hacen por concepto.
  if (libros.empresa.llevaPlanilla) await libros.contadora.get('/api/planilla/conceptos');
  const llaves = {
    cuentaBancaria: `Cuenta de la empresa ${libros.empresa.clave}`,
    gastos: [...libros.gasto.keys()],
    conceptosDeBancos: [...libros.bancos.keys()],
  };
  await importar(libros.contadora, `${RUTA}/enlaces`, await libroDeEnlaces(enlacesDe(libros.empresa, llaves)));
}

/** La partida del contador: el capital con que la empresa llega, contra la puente que mueven los módulos. */
async function apertura({ contadora, empresa }: Libros): Promise<void> {
  const monto = q(empresa.aperturaDeBanco);
  const filas = [
    [codigoDe('Puente de apertura'), monto, ''],
    [codigoDe('Capital'), '', monto],
  ];
  await importar(contadora, `${RUTA}/inicio/apertura`, await libroDeExcel(['Cuenta', 'Debe', 'Haber'], filas));
  const { elementos } = await contadora.get<{ elementos: { id: string; estado: string }[] }>(
    `${RUTA}/partidas?tipo=apertura&limite=50`,
  );
  for (const { id } of elementos.filter(({ estado }) => estado === 'borrador')) {
    await contadora.post(`${RUTA}/partidas/${id}/contabilizar`, {});
  }
}

export async function iniciarContabilidad(libros: Libros): Promise<void> {
  const { contadora, plan } = libros;
  await contadora.put(`${RUTA}/inicio`, {
    ...{ fecha: plan.fechaDeInicio, caso: 'desde_la_carga', mascara: '9.9.99.99' },
    ...FIRMAS_DE_EJEMPLO,
  });
  await importar(contadora, `${RUTA}/cuentas`, await libroDeCuentas());
  await enlazar(libros);
  await apertura(libros);
}

/** Cerrar la carga inicial arma las aperturas de los módulos. */
export async function cerrarLaCargaInicial({ contadora, id }: Libros): Promise<void> {
  const ruta = `/api/empresas/${id}/carga-inicial`;
  const { huella } = await contadora.get<{ huella: string }>(`${ruta}/revision-de-cierre`);
  await contadora.post(`${ruta}/cerrar`, { huella, motivo: 'La empresa de la demo empieza con solo su banco' });
}

interface Revision {
  huella: string;
}

/** Cierra los meses en orden, con la huella de lo que se revisó. */
export async function cerrarMeses({ contadora }: Libros, meses: readonly string[]): Promise<void> {
  for (const mes of meses) {
    const ruta = `${RUTA}/periodos/${Number(mes.slice(0, 4))}/${Number(mes.slice(5, 7))}`;
    const { huella } = await contadora.post<Revision>(`${ruta}/revision`);
    await contadora.post(`${ruta}/cerrar`, { huella, motivo: 'Mes revisado en la demostración' });
  }
}
