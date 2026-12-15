'use strict';
// Stable sorting preserves separate source records, including repeated nicknames.
window.KunkunTables = {
  deletePlayer(data, index) {
    const nickname=this.nicknameKey(data.players[index].nickname);
    data.players.splice(index,1);
    if(nickname&&!data.players.some(p=>this.nicknameKey(p.nickname)===nickname)){
      for(const row of data.characters){
        if(this.nicknameKey(row.owner)===nickname)row.owner='';
      }
    }
    this.syncNamings(data.players,data.characters);
  },
  crownBaseName(value) {
    return this.nicknameKey(String(value||'')).toLowerCase().split(/[\\/]/).pop().replace(/\.def$/,'').replace(/\d+p$/,'');
  },
  uniqueCrownCount(names) {
    return new Set((names||[]).map(n=>this.crownBaseName(n))).size;
  },
  crownMultiplier(existingCount) {
    const count=Math.max(0,Math.floor(Number(existingCount)||0));
    const next=count+1;
    return next<=4 ? 1 : Math.pow(2, Math.ceil((next-4)/2));
  },
  nextCrownCost(baseCost, existingCount) {
    return Number(baseCost||0) * this.crownMultiplier(existingCount);
  },
  formatLevel(level) {
    var n=Number(level);if(!isFinite(n))return '';
    var sign=n<0?'-':'';n=Math.abs(n);
    if(n>=100000000)return sign+String(Math.round(n/1000000)/100).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')+'E';
    if(n>=10000)return sign+String(Math.round(n/100)/100).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')+'W';
    return sign+String(Math.trunc(n));
  },
  bloodLevel(record) {
    const values=['attack','defense','health'].map(field=>record[field]);
    return values.reduce((sum,v)=>sum+Math.round(Number(v)*100),0)/100;
  },
  findPlayers(players, query) {
    const key=this.nicknameKey(query).toLocaleLowerCase();
    if(!key)return [];
    const exact=players.filter(p=>this.nicknameKey(p.nickname).toLocaleLowerCase()===key);
    return exact.length?exact:players.filter(p=>this.nicknameKey(p.nickname).toLocaleLowerCase().includes(key));
  },
  excludeBloodCharacters(characters,bloodbags) {
    const base=value=>this.nicknameKey(value).toLocaleLowerCase().split(/[\\/]/).pop().replace(/\.def$/,'').replace(/\d+p$/,'');
    const names=new Set(bloodbags.map(b=>base(b.name)));
    return characters.filter(c=>!names.has(base(c.name)));
  },
  nicknameKey(value) { return value.trim().normalize('NFKC'); },
  mergePlayers(players) {
    const groups = new Map();
    for (const player of players) {
      const key = this.nicknameKey(player.nickname);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(player);
    }
    const sum = (rows, field) => {
      const values = rows.map(p=>p[field]).filter(v=>v!==null&&v!==undefined&&v!=='');
      return values.length ? values.reduce((total,v)=>total+Math.round(Number(v)*100),0)/100 : null;
    };
    return Array.from(groups.values(), rows => ({...rows[0], fragments:sum(rows,'fragments')===null?null:Math.round(sum(rows,'fragments')),tickets:sum(rows,'tickets'),namings:[...new Set(rows.flatMap(p=>p.namings||[]))],label:[...new Set(rows.map(p=>p.label).filter(Boolean))].join('；'),note:[...new Set(rows.map(p=>p.note).filter(Boolean))].join('\n')}));
  },
  syncNamings(players, characters, addMissing=false) {
    const owners=new Map();
    for(const c of characters){const key=this.nicknameKey(c.owner);if(!key)continue;if(!owners.has(key))owners.set(key,new Set());owners.get(key).add(c.name);}
    if(addMissing){
      const existing=new Set(players.map(p=>this.nicknameKey(p.nickname)));
      for(const nickname of owners.keys())if(!existing.has(nickname))players.push({key:crypto.randomUUID(),nickname,fragments:0,tickets:null,namings:[],label:'',note:''});
    }
    for(const p of players)p.namings=[...(owners.get(this.nicknameKey(p.nickname))||[])];
  },
  sortRecords(records, field, direction = 'desc') {
    return records.map((record, index) => ({ record, index })).sort((a, b) => {
      const av = a.record[field], bv = b.record[field];
      const am = av === null || av === undefined || av === '';
      const bm = bv === null || bv === undefined || bv === '';
      if (am !== bm) return am ? 1 : -1;
      if (am && bm) return a.index - b.index;
      const difference = direction === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
      return difference || a.index - b.index;
    }).map(({ record }) => record);
  }
};

window.KunkunTables.formatW = function (n) {
  if (n === null || n === undefined || n === '') return '';
  n = Number(n);
  if (!isFinite(n)) return String(n);
  if (Math.abs(n) >= 10000) {
    var v = Math.round(n / 100) / 100;
    return String(v).replace(/\.0+$/, '') + 'W';
  }
  return String(n);
};
window.KunkunTables.formatCost = function (n) {
  var v = window.KunkunTables.formatW(n);
  return v ? v + '（we）' : '';
};
window.KunkunTables.parseW = function (s) {
  s = String(s === null || s === undefined ? '' : s).trim().replace(/,/g, '')
    .replace(/\s*（we）\s*$/i, '').replace(/\s*\(we\)\s*$/i, '');
  if (!s) return null;
  var m = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*([Ww万]?)$/);
  if (!m) return null;
  var v = Number(m[1]);
  if (!isFinite(v)) return null;
  return m[2] ? Math.round(v * 10000) : v;
};
