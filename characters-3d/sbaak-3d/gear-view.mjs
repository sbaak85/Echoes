export function equipmentView(model, buttons) {
  const groups=new Map(buttons.map(b=>[b.dataset.gear,[]]));
  model.traverse(mesh=>{
    if(mesh.isSkinnedMesh)groups.get(mesh.material.name.split(':')[0])?.push(mesh);
  });
  function sync(){
    for(const b of buttons){
      const on=b.getAttribute('aria-pressed')==='true';
      for(const mesh of groups.get(b.dataset.gear))mesh.visible=on;
    }
  }
  for(const b of buttons){
    if(!groups.get(b.dataset.gear).length)throw Error('Missing '+b.dataset.gear);
    b.onclick=()=>{
      b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
      sync();
    };
    b.disabled=false;
  }
  sync();
  return sync;
}
