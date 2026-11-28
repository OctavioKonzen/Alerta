// "Tocar como alarme": quando chega um alerta, o celular repete a notificacao
// N vezes a cada X segundos (como um despertador). Parar: abrir o app ou tocar na notificacao.
// Funciona com o app fechado: a nuvem manda tambem uma mensagem silenciosa (so dados)
// que acorda esta tarefa, e ela agenda as repeticoes no proprio Android.
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TAREFA_ALARME = 'ALARME_ALERTA';
const CHAVE = 'alarme_config';
export const PADRAO_ALARME = { vezes: 1, intervalo: 5, som: true };

export async function lerAlarme() {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(CHAVE)) || 'null');
    return { ...PADRAO_ALARME, ...(v || {}) };
  } catch {
    return { ...PADRAO_ALARME };
  }
}

export async function salvarAlarme(cfg) {
  await AsyncStorage.setItem(CHAVE, JSON.stringify(cfg));
}

// Agenda as repeticoes (a primeira notificacao ja veio da nuvem).
export async function agendarRepeticoes(titulo, corpo, link, cfg) {
  const c = cfg || (await lerAlarme());
  const vezes = Math.max(1, Math.min(30, Number(c.vezes) || 1));
  const intervalo = Math.max(2, Math.min(120, Number(c.intervalo) || 5));
  for (let i = 1; i < vezes; i++) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: titulo || 'Alerta Roblox',
        body: `${corpo || ''}${corpo ? '\n' : ''}(alarme ${i + 1}/${vezes} · abra o app para parar)`,
        sound: c.som ? 'default' : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { link: link || '', alarme: true },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: i * intervalo,
        channelId: c.som ? 'alertas' : 'alertas_silencio',
      },
    });
  }
}

// Para o alarme: cancela as repeticoes que ainda nao tocaram.
export async function pararAlarme() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}

// Acha os campos da mensagem silenciosa, seja qual for o formato que o Android entregar.
function camposDaMensagem(dado) {
  const fila = [dado];
  for (let n = 0; n < 8 && fila.length; n++) {
    let d = fila.shift();
    if (typeof d === 'string') {
      try { d = JSON.parse(d); } catch { continue; }
    }
    if (!d || typeof d !== 'object') continue;
    if (d.tipo === 'alarme') return d;
    for (const k of ['data', 'notification', 'request', 'content', 'dataString', 'body']) {
      if (d[k] !== undefined) fila.push(d[k]);
    }
  }
  return null;
}

TaskManager.defineTask(TAREFA_ALARME, async ({ data, error }) => {
  if (error) return;
  const m = camposDaMensagem(data);
  if (!m) return;
  await agendarRepeticoes(m.titulo, m.corpo, m.link);
});

export async function registrarTarefaAlarme() {
  try {
    await Notifications.registerTaskAsync(TAREFA_ALARME);
  } catch {}
}
