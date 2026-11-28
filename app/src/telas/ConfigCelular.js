import { useEffect, useState } from 'react';
import { Alert, Switch, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../supabase';
import { cores, s } from '../estilo';
import { agendarRepeticoes, lerAlarme, salvarAlarme } from '../alarme';
import { criarCanal } from '../notificacoes';

// Tempo minimo entre dois avisos da MESMA frase no celular (o Discord tem o seu,
// escolhido pelo administrador de cada servidor no site).
const OPCOES = [
  [30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [360, '6 min'],
  [600, '10 min'], [900, '15 min'], [1800, '30 min'], [3600, '1 h'],
];

export default function ConfigCelular({ userId }) {
  const [intervalo, setIntervalo] = useState(360);
  const [som, setSom] = useState(true);
  const [aviso, setAviso] = useState('');
  const [alarme, setAlarme] = useState({ vezes: 1, intervalo: 5 });

  useEffect(() => { lerAlarme().then(setAlarme); }, []);

  function mudarAlarme(campo, delta, min, max) {
    const novo = { ...alarme, som, [campo]: Math.max(min, Math.min(max, (alarme[campo] || 0) + delta)) };
    setAlarme(novo);
    salvarAlarme(novo).catch(() => {});
  }

  async function testarAlarme() {
    await criarCanal();
    const cfg = { ...alarme, som };
    await agendarRepeticoes('Teste do alarme', 'Assim o celular vai tocar quando chegar um alerta.', '',
      { ...cfg, vezes: cfg.vezes + 1 });
    Alert.alert('Teste do alarme', `Saia do app agora. Ele vai tocar ${cfg.vezes} vez(es), a cada ${cfg.intervalo} s. Abra o app para parar.`);
  }

  useEffect(() => {
    supabase.from('config_usuario').select('intervalo_celular, som_celular').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (error) { setAviso('Configuracao ainda nao disponivel (falta o SQL 0014 na nuvem).'); return; }
        if (data) { setIntervalo(data.intervalo_celular); setSom(data.som_celular); }
      });
  }, [userId]);

  async function salvar(novo) {
    const cfg = { intervalo_celular: intervalo, som_celular: som, ...novo };
    setIntervalo(cfg.intervalo_celular); setSom(cfg.som_celular);
    salvarAlarme({ ...alarme, som: cfg.som_celular }).catch(() => {});
    const { error } = await supabase.from('config_usuario')
      .upsert({ user_id: userId, ...cfg, updated_at: new Date().toISOString() });
    setAviso(error ? 'Nao consegui salvar: ' + error.message : 'Salvo!');
  }

  return (
    <View style={s.cartao}>
      <Text style={[s.valor, { fontWeight: '700', marginBottom: 4 }]}>Notificacoes do celular</Text>
      <Text style={{ color: cores.fraco, fontSize: 13, marginBottom: 8 }}>
        Novo alerta da MESMA frase so depois de (evita o mesmo evento chegar repetido):
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {OPCOES.map(([seg, nome]) => (
          <TouchableOpacity key={seg} onPress={() => salvar({ intervalo_celular: seg })}
            style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1,
              borderColor: seg === intervalo ? cores.destaque : cores.borda,
              backgroundColor: seg === intervalo ? cores.destaque : 'transparent' }}>
            <Text style={{ color: seg === intervalo ? '#fff' : cores.texto, fontSize: 13 }}>{nome}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <Text style={s.valor}>Som da notificacao</Text>
        <Switch value={som} onValueChange={(v) => salvar({ som_celular: v })}
          trackColor={{ true: cores.destaque }} />
      </View>
      <Text style={[s.valor, { fontWeight: '700', marginTop: 16 }]}>Alarme de cada alerta</Text>
      <Text style={{ color: cores.fraco, fontSize: 12, marginBottom: 6 }}>
        Quando chega um alerta, o celular toca de novo várias vezes. Para parar: abra o app ou toque na notificação.
      </Text>
      <Contador rotulo="Tocar" valor={alarme.vezes} sufixo={alarme.vezes === 1 ? 'vez (sem alarme)' : 'vezes'}
        menos={() => mudarAlarme('vezes', -1, 1, 30)} mais={() => mudarAlarme('vezes', 1, 1, 30)} />
      <Contador rotulo="A cada" valor={alarme.intervalo} sufixo={alarme.intervalo === 1 ? "segundo" : "segundos"}
        menos={() => mudarAlarme('intervalo', -1, 1, 60)} mais={() => mudarAlarme('intervalo', 1, 1, 60)} />
      <TouchableOpacity style={s.botaoSec} onPress={() => testarAlarme().catch((e) => Alert.alert('Alarme', e.message))}>
        <Text style={s.botaoSecTexto}>Testar alarme</Text>
      </TouchableOpacity>
      {aviso ? <Text style={{ color: cores.fraco, fontSize: 12, marginTop: 6 }}>{aviso}</Text> : null}
    </View>
  );
}

function Contador({ rotulo, valor, sufixo, menos, mais }) {
  const b = { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: cores.borda,
    alignItems: 'center', justifyContent: 'center' };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
      <Text style={{ color: cores.fraco, width: 60 }}>{rotulo}</Text>
      <TouchableOpacity style={b} onPress={menos}><Text style={{ color: cores.texto, fontSize: 18 }}>−</Text></TouchableOpacity>
      <Text style={{ color: cores.texto, fontSize: 16, fontWeight: '700', width: 44, textAlign: 'center' }}>{valor}</Text>
      <TouchableOpacity style={b} onPress={mais}><Text style={{ color: cores.texto, fontSize: 18 }}>+</Text></TouchableOpacity>
      <Text style={{ color: cores.fraco, marginLeft: 10 }}>{sufixo}</Text>
    </View>
  );
}
