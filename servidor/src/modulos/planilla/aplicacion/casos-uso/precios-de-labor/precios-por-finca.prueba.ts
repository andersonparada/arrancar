import { beforeEach, describe, expect, it } from 'vitest';
import { finca } from '../../../pruebas/dobles-de-labores.js';
import { escenarioDePrecios, HOY, operador, vista } from '../../../pruebas/escenario-de-precios.js';
import type { SolicitudDePrecio } from '../../dto/labor.dto.js';
import { AnularPrecioDeLabor } from './anular-precio.js';
import { ListarPreciosQueNoAlcanzan } from './listar-precios-que-no-alcanzan.js';

const escenario = escenarioDePrecios();
const { crearForma, poner, sustituir } = escenario;
let mundo: typeof escenario.mundo;

beforeEach(async () => {
  mundo = await escenario.reiniciar();
});

describe('qué es bajar, con varias fincas', () => {
  it('un precio de finca menor que el general es rebaja', async () => {
    const id = await crearForma();
    await poner(id);
    await expect(poner(id, { localidadId: 'sur', precio: '8' })).rejects.toThrow('motivo');
  });

  it('el precio puesto en una finca no quita la comparación de las demás con la forma inactivada', async () => {
    const nueva = await sustituir({ precio: '12' });
    await poner(nueva, { localidadId: 'norte' });

    await expect(poner(nueva, { localidadId: 'sur', precio: '8' })).rejects.toThrow('motivo');
    await expect(poner(nueva, { localidadId: 'sur', precio: '8', vigenteDesde: '2026-12-01' })).rejects.toThrow('hoy');
  });

  it('un precio alto para muy después no quita la comparación desde hoy', async () => {
    const nueva = await sustituir({ precio: '12' });
    await poner(nueva, { precio: '15', vigenteDesde: '2027-06-01' });

    await expect(poner(nueva, { precio: '8' })).rejects.toThrow('motivo');
  });

  it('el general de la nueva se compara también con los de finca de la inactivada', async () => {
    const nueva = await sustituir({ localidadId: 'norte', precio: '12' });

    await expect(poner(nueva, { precio: '8' })).rejects.toThrow('motivo');
  });
});

describe('el precio de una finca frente a los generales que taparía', () => {
  const DIEZ_DIAS_ANTES = '2026-12-13';
  const AYER = '2026-12-22';
  const ENERO = '2027-01-01';
  const enSur = (precio: string, cambios: Partial<SolicitudDePrecio> = {}) => ({
    localidadId: 'sur',
    precio,
    ...cambios,
  });

  async function conGenerales(desdeElSegundo: string): Promise<string> {
    const id = await crearForma();
    await poner(id, { precio: '10', vigenteDesde: DIEZ_DIAS_ANTES });
    await poner(id, { precio: '15', vigenteDesde: desdeElSegundo });
    return id;
  }

  it('puesto hacia atrás, se compara también con el general que rige hoy', async () => {
    const id = await conGenerales(HOY);

    await expect(poner(id, enSur('12', { vigenteDesde: AYER }))).rejects.toThrow('hoy');
    expect(mundo.precios.filas).toHaveLength(2);
  });

  it('sube lo que hoy se paga pero menos que un alza ya cargada: solo avisa y la constancia guarda lo comparado', async () => {
    const id = await conGenerales(ENERO);

    const { avisos } = await poner(id, enSur('12'));

    expect(avisos.map((aviso) => aviso.mensaje)).toContain(
      'Sur queda en Q12.00: el precio general de Q15.00 desde el 01/01/2027 no le aplicará. Si ya se lo ofreció a esa gente o hace el mismo trabajo que las demás fincas, revíselo.',
    );
    expect(mundo.auditoria.entradas.at(-1)?.anterior).toMatchObject({
      precioAnterior: '10',
      precioAnteriorDesde: DIEZ_DIAS_ANTES,
      precioAnteriorEsGeneral: true,
      generalesQueNoLeAplican: [{ precio: '15', vigenteDesde: ENERO }],
      precioNuevo: '12',
    });
    expect(mundo.precios.filas.at(-1)?.motivo).toBeNull();
  });

  it('un general que empieza cuando la finca ya tiene otro propio no cuenta', async () => {
    const id = await conGenerales(ENERO);
    await poner(id, enSur('20', { vigenteDesde: ENERO }));

    await expect(poner(id, enSur('12'))).resolves.toBeDefined();
  });

  it('a la finca con precio propio que ya rige no le tocan los generales', async () => {
    const id = await crearForma();
    await poner(id, enSur('11', { vigenteDesde: DIEZ_DIAS_ANTES }));
    await poner(id, { precio: '15', vigenteDesde: ENERO });

    await expect(poner(id, enSur('12'))).resolves.toBeDefined();
  });

  it('también con la forma que sustituye a otra y aún no tiene precio que rija', async () => {
    const nueva = await sustituir({ precio: '10' });
    await poner(nueva, { precio: '15', vigenteDesde: ENERO });

    await expect(poner(nueva, enSur('8'))).rejects.toThrow('motivo');
    await expect(poner(nueva, enSur('12'))).resolves.toBeDefined();
  });
});

describe('anular el precio de una finca', () => {
  it('quien no la tiene asignada no lo encuentra, y sigue vigente', async () => {
    const { precio } = await poner(await crearForma(), { localidadId: 'sur' });
    mundo.escenario.localidades = [finca('norte', 'Norte')];
    const anulacion = { precioId: precio.id, motivo: 'mal escrito' };
    const anular = new AnularPrecioDeLabor(mundo.dependencias).ejecutar(operador, anulacion, vista);

    await expect(anular).rejects.toThrow('El precio');
    expect((await mundo.precios.obtener(precio.id)).estado).toBe('vigente');
  });
});

describe('las formas que sustituye', () => {
  it('cuentan aunque la unidad se escriba sin tilde', async () => {
    const vieja = await crearForma({ variante: 'vieja', unidad: 'cajón' });
    await poner(vieja);
    await escenario.inactivar(vieja);
    const nueva = await crearForma({ variante: 'nueva', unidad: 'Cajon' });

    await expect(poner(nueva, { precio: '8' })).rejects.toThrow('motivo');
  });

  it('cuentan también las alzas que dejaron cargadas para después', async () => {
    const nueva = await sustituir({ precio: '10' }, { precio: '15', vigenteDesde: '2027-01-01' });

    await expect(poner(nueva, { precio: '12' })).rejects.toThrow('motivo');
  });
});

describe('precios que ya no alcanzan', () => {
  const porDia = () => crearForma({ forma: 'dia', unidad: null, usaJornalDeLaPersona: false });
  const cortos = () => new ListarPreciosQueNoAlcanzan(mundo.dependencias).ejecutar(operador);

  beforeEach(() => {
    mundo.escenario.minimos = { hoy: '119.21', futuro: { desde: '2027-01-01', diario: '126.36' } };
  });

  it('el general sigue saliendo aunque la única finca tenga precio propio más adelante', async () => {
    mundo.escenario.localidades = [finca('norte', 'Norte')];
    const id = await porDia();
    await poner(id, { precio: '100' });
    await poner(id, { localidadId: 'norte', precio: '130', vigenteDesde: '2027-01-15' });

    expect(await cortos()).toMatchObject([{ localidadId: null, precio: '100', desde: HOY }]);
  });

  it('salen el que rige y el que empieza después, cada uno desde su día', async () => {
    const id = await porDia();
    await poner(id, { precio: '100' });
    await poner(id, { precio: '120', vigenteDesde: '2027-01-04' });

    expect(await cortos()).toMatchObject([
      { precio: '100', desde: HOY },
      { precio: '120', minimoDiario: '126.36', desde: '2027-01-04' },
    ]);
  });
});
