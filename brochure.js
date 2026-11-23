// Brochure request form (homepage #brochure)
// 1. Emails the request to info@sonderandmetric.com instantly via FormSubmit
// 2. Keeps a record in Supabase (public.brochure_requests)
(function(){
  var root=document.getElementById('brochure');if(!root)return;
  var NOTIFY_URL='https://formsubmit.co/ajax/info@sonderandmetric.com';
  var SB_URL='https://hmjebqoeqffqljfyasys.supabase.co/rest/v1/brochure_requests';
  var SB_KEY='sb_publishable_4Ygs0LUE0k3zCend3umi0w_3qw_VUhr';
  var openBtn=root.querySelector('.smb__open'),form=root.querySelector('.smb__form'),
      thanks=root.querySelector('.smb__thanks'),msg=form.querySelector('.smb__msg'),
      submit=form.querySelector('button[type=submit]');

  function open(e){if(e)e.preventDefault();
    if(!thanks.hidden){thanks.focus();return}
    form.hidden=false;openBtn.hidden=true;openBtn.setAttribute('aria-expanded','true');
    form.querySelector('input').focus({preventScroll:true});
    form.scrollIntoView({behavior:'smooth',block:'center'})}
  openBtn.addEventListener('click',open);
  root.querySelector('.smb__stack').addEventListener('click',open);

  function done(){form.hidden=true;thanks.hidden=false;thanks.focus()}

  form.addEventListener('submit',function(e){
    e.preventDefault();msg.textContent='';
    var f=new FormData(form);
    if(f.get('website')){done();return}
    var data={name:(f.get('name')||'').trim(),email:(f.get('email')||'').trim(),
      company:(f.get('company')||'').trim(),role:(f.get('role')||'').trim()||null,source:'homepage'};
    var bad=null;
    form.querySelectorAll('input[required]').forEach(function(i){
      var ok=i.value.trim()&&i.checkValidity();i.setAttribute('aria-invalid',ok?'false':'true');if(!ok&&!bad)bad=i});
    if(bad){msg.textContent='Please add your name, a valid work email and your company.';bad.focus();return}
    submit.disabled=true;submit.textContent='Sending…';

    var notify=fetch(NOTIFY_URL,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({
        _subject:'New brochure request: '+data.name+', '+data.company,
        _template:'table',_captcha:'false',_replyto:data.email,
        Name:data.name,Email:data.email,Company:data.company,Role:data.role||'(not given)',
        'Next step':'Reply to this email with the brochure PDF attached.'
      })}).then(function(r){return r.ok}).catch(function(){return false});

    var save=fetch(SB_URL,{method:'POST',headers:{'apikey':SB_KEY,'Content-Type':'application/json','Prefer':'return=minimal'},
      body:JSON.stringify(data)}).then(function(r){return r.ok}).catch(function(){return false});

    Promise.all([notify,save]).then(function(res){
      if(res[0]||res[1]){done();return}
      submit.disabled=false;submit.innerHTML='Send me the brochure &rarr;';
      msg.innerHTML='Something went wrong. Please email <a href="mailto:info@sonderandmetric.com?subject=Brochure%20request">info@sonderandmetric.com</a> and we’ll send it over.';
    });
  });
})();
