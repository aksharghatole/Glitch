import test from 'node:test';
import assert from 'node:assert/strict';
import {initGarage} from '../js/garage-ui.js';
import {normalizeGarageSave} from '../js/garage.js';

test('garage shows shortfalls and refreshes affordability after purchase',()=>{
  const original=globalThis.document;
  const element=()=>({children:[],listeners:{},textContent:'',disabled:false,
    setAttribute(){},insertBefore(){},replaceChildren(){this.children=[];},
    append(...items){this.children.push(...items);},
    addEventListener(name,fn){this.listeners[name]=fn;}});
  const ids=Object.fromEntries(['garage-panel','garage-cash','garage-cars','garage-parts','btn-close-garage','btn-garage'].map(id=>[id,element()]));
  globalThis.document={getElementById:id=>ids[id],createElement:element};
  try{
    const Save={data:normalizeGarageSave({cash:1200})};
    let saves=0;
    initGarage({Save,UI:{hideSettings(){},hideOverlay(){},showOverlay(){}},Input:{clear(){}},saveProgress(){saves++;}});
    ids['btn-garage'].listeners.click();
    const button=(group,index)=>ids[group].children[index].children[2];
    assert.equal(button('garage-cars',1).disabled,false);
    assert.equal(button('garage-cars',2).disabled,true);
    assert.equal(button('garage-cars',2).textContent,'NEED $600 MORE');
    button('garage-cars',1).listeners.click();
    assert.equal(Save.data.cash,0);
    assert.equal(Save.data.equippedCar,'nimble');
    assert.equal(saves,1);
    assert.equal(button('garage-parts',0).disabled,true);
    assert.equal(button('garage-parts',0).textContent,'NEED $500 MORE');
    assert.equal(button('garage-cars',0).disabled,false);
    Save.data.cash=500;
    ids['btn-garage'].listeners.click();
    button('garage-parts',0).listeners.click();
    assert.equal(Save.data.cash,0);
    assert.equal(button('garage-parts',0).textContent,'UNEQUIP');
    button('garage-parts',0).listeners.click();
    assert.equal(Save.data.equippedParts.handling,undefined);
    assert.deepEqual(Save.data.ownedParts.handling,['grip']);
    assert.equal(button('garage-parts',0).textContent,'EQUIP');
    button('garage-parts',0).listeners.click();
    assert.equal(Save.data.equippedParts.handling,'grip');
    assert.equal(Save.data.cash,0);
  }finally{globalThis.document=original;}
});


test('garage warns when a purchase cannot be persisted',()=>{
  const original=globalThis.document;
  const element=()=>({children:[],listeners:{},textContent:'',disabled:false,
    setAttribute(){},insertBefore(child){this.status=child;},replaceChildren(){this.children=[];},
    append(...items){this.children.push(...items);},
    addEventListener(name,fn){this.listeners[name]=fn;}});
  const ids=Object.fromEntries(['garage-panel','garage-cash','garage-cars','garage-parts','btn-close-garage','btn-garage'].map(id=>[id,element()]));
  globalThis.document={getElementById:id=>ids[id],createElement:element};
  try{
    const Save={data:normalizeGarageSave({cash:1200})};
    initGarage({Save,UI:{hideSettings(){},hideOverlay(){},showOverlay(){}},Input:{clear(){}},saveProgress(){return false;}});
    ids['btn-garage'].listeners.click();
    ids['garage-cars'].children[1].children[2].listeners.click();
    assert.equal(Save.data.equippedCar,'nimble');
    assert.match(ids['garage-panel'].status.textContent,/only active for this session; storage is unavailable/);
  }finally{globalThis.document=original;}
});
