import assert from 'node:assert/strict';
import test from 'node:test';
import { ARCADE_GAMES } from '../src/data/shinobiArcadeCatalog';
import { SHINOBI_QUEST_WORLDS } from '../src/data/shinobiQuestCatalog';
import { practiceBank } from '../src/data/practiceBank';
import { getQuestWorkspace, completeQuestNode, launchBossChallenge, verifyBossChallengeCompletion } from '../src/services/shinobiQuestService';
import { getTestSession, submitTestSession } from '../src/services/tsukuyomiService';
import { drawPractice, parseCards } from '../src/services/practiceEngine';

test('each quiz has fifty distinct cards with usable choices and no early repeats', () => {
  const topics = [...ARCADE_GAMES.filter(g => g.engine === 'challenge'), ...SHINOBI_QUEST_WORLDS];
  for (const {id} of topics) {
    const bank = practiceBank(id);
    assert.ok(bank.length >= 50, id);
    assert.equal(new Set(bank.map(q => q.prompt)).size, bank.length, id);
    for (const q of bank) {
      assert.equal(new Set(q.options).size, 4, q.prompt);
      assert.ok(q.options.includes(q.answer) && q.explanation && q.options.every(Boolean));
    }
    const rounds = Array.from({length: 5}, () => drawPractice('test', id, id, 10)).flat();
    assert.equal(new Set(rounds.map(q => q.prompt)).size, 50, id);
    assert.equal(new Set(drawPractice('second', id, id, 50).map(q => q.prompt)).size, 50, id);
  }
});

test('reject broken, repeated and unanswerable AI cards', () => {
  const q = {prompt:'Which is prime?', options:['2','4','6','8'], answer:'2', explanation:'Only 2 is prime here.'};
  assert.deepEqual(parseCards('bad response'), []);
  assert.equal(parseCards(JSON.stringify([q, null, {...q, prompt:' WHICH IS PRIME! '},
    {...q, prompt:'Invalid options?', options:['2',' 2','6','8']},
    {...q, prompt:'Missing answer?', answer:'3'}])).length, 1);
});

test('all worlds unlock and grade by subject',async()=>{
 const owner='learning';
 for(const [index,world] of SHINOBI_QUEST_WORLDS.entries()){
 const answers=new Map(practiceBank(world.id).map(q=>[q.prompt,q.answer]))
 for(let j=0;j<3;j++){
 const node=getQuestWorkspace(owner).worlds[index].nodes[j]
 assert.ok(node.unlocked)
 assert.equal(node.quizAnswer,'')
 assert.equal((await completeQuestNode(owner,node.id)).status,400)
 assert.equal((await completeQuestNode(owner,node.id,answers.get(node.quizQuestion))).status,200)
 }
 const id=world.nodes[3].id
 const run=await launchBossChallenge(owner,id)
 if (!('questions' in run) || !run.questions) throw new Error('Boss launch failed');
 assert.equal(run.questions.length,10)
 assert.equal(getTestSession('someone',run.test.id),null)
 assert.equal((await verifyBossChallengeCompletion(owner,id,'other')).status,400)
 assert.ok(run.questions.every(q=>!('correctAnswer' in q) && q.chapter===world.nodes[3].chapter))
 const result=await submitTestSession(owner,run.test.id,{answers:Object.fromEntries(run.questions.map(q=>[q.id,answers.get(q.prompt)!]))})
 assert.equal(result?.test.score,10)
 assert.equal((await verifyBossChallengeCompletion(owner,id,run.test.id)).status,200)
 }
})
