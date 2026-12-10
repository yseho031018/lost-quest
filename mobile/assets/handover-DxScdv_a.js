let e=null;function l(n,t=Date.now()){e={...n,at:t}}function r(n=Date.now()){const t=e;if(e=null,!t||n-t.at>18e5)return null;const{at:a,...o}=t;return o}export{l as s,r as t};
